import {
    type Attributes,
    type Context,
    type Span,
    SpanKind,
    SpanStatusCode,
    trace,
} from "@opentelemetry/api";
import type {
    ReadableSpan,
    SpanExporter,
    SpanProcessor,
} from "@opentelemetry/sdk-trace";
import type { EventFields } from "./fields";

type Root = { span: Span; httpCalls: number; httpMs: number };

/**
 * The local root span (the wide event) of each open trace in this process.
 * On globalThis: Next bundles instrumentation.ts and route code separately, so a module-level Map would be two Maps.
 */
const ROOTS = Symbol.for("radar.telemetry.roots");
const store = globalThis as { [ROOTS]?: Map<string, Root> };
store[ROOTS] ??= new Map();
const roots = store[ROOTS];

/** Fields on the wide event: the root span of the current unit of work, from any call depth. */
export const event = {
    set(fields: Partial<EventFields>) {
        const active = trace.getActiveSpan();
        if (!active) return;
        roots.get(active.spanContext().traceId)?.span.setAttributes(fields);
    },
};

/** One wide event per unit of work that no instrumentation starts a span for (worker ticks, purges). */
export function withEvent<T>(
    name: string,
    fields: Partial<EventFields>,
    fn: () => Promise<T>,
): Promise<T> {
    return trace
        .getTracer("radar")
        .startActiveSpan(name, { root: true }, async (span) => {
            span.setAttributes(fields);
            try {
                return await fn();
            } catch (error) {
                const err =
                    error instanceof Error ? error : new Error(String(error));
                span.recordException(err);
                span.setAttributes({ "error.type": err.name });
                span.setStatus({ code: SpanStatusCode.ERROR });
                throw error;
            } finally {
                span.end();
            }
        });
}

const ms = ([s, ns]: [number, number]) => s * 1e3 + ns / 1e6;

/** Tracks root spans and rolls outbound HTTP calls up onto them. Register before the export processor. */
export class RootSpanProcessor implements SpanProcessor {
    onStart(span: Span, parentContext: Context) {
        const parent = trace.getSpan(parentContext)?.spanContext();
        if (parent && !parent.isRemote) return;
        roots.set(span.spanContext().traceId, {
            span,
            httpCalls: 0,
            httpMs: 0,
        });
    }

    onEnd(span: ReadableSpan) {
        const { traceId, spanId } = span.spanContext();
        const root = roots.get(traceId);
        if (!root) return;
        if (root.span.spanContext().spanId === spanId) {
            roots.delete(traceId);
            return;
        }
        const a = span.attributes;
        if (
            span.kind === SpanKind.CLIENT &&
            (a["http.request.method"] ?? a["http.method"])
        ) {
            root.httpCalls += 1;
            root.httpMs += ms(span.duration);
            root.span.setAttributes({
                "app.http_client.call_count": root.httpCalls,
                "app.http_client.duration_ms": Math.round(root.httpMs),
            } satisfies Partial<EventFields>);
        }
    }

    forceFlush = () => Promise.resolve();
    shutdown = () => Promise.resolve();
}

const URL_KEYS = [
    "http.target",
    "http.url",
    "url.full",
    "url.path",
    "next.rsc",
    "next.span_name",
];
const DROP_KEYS = new Set(["url.query", "client.address", "http.client_ip"]);
const ALLOWED_HEADERS = ["user-agent", "content-type", "content-length"];

/** Drops the query (unsubscribe and magic-link tokens) and the token segment of webhook URLs (Discord). */
export const cleanUrl = (value: string) =>
    value
        .split("?")[0]
        .replace(/(\/webhooks\/[^/\s]+\/)[^/\s]+/g, "$1[redacted]");

/** Privacy allowlist applied to every exported span: no query strings, no client IP, only allowed headers. */
export function scrub(attributes: Attributes): Attributes {
    const out: Attributes = {};
    for (const [key, value] of Object.entries(attributes)) {
        if (DROP_KEYS.has(key)) continue;
        const header = /^http\.(request|response)\.header\.(.+)$/.exec(key);
        if (header && !ALLOWED_HEADERS.includes(header[2])) continue;
        out[key] =
            URL_KEYS.includes(key) && typeof value === "string"
                ? cleanUrl(value)
                : value;
    }
    return out;
}

export class ScrubbingExporter implements SpanExporter {
    constructor(private readonly inner: SpanExporter) {}

    export(spans: ReadableSpan[], done: Parameters<SpanExporter["export"]>[1]) {
        // Object.create keeps the span's methods and getters; only attributes change.
        this.inner.export(
            spans.map((span) =>
                Object.create(span, {
                    name: { value: cleanUrl(span.name) },
                    attributes: { value: scrub(span.attributes) },
                }),
            ),
            done,
        );
    }

    shutdown = () => this.inner.shutdown();
    forceFlush = () => this.inner.forceFlush?.() ?? Promise.resolve();
}
