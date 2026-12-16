import { context, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
    InMemorySpanExporter,
    SimpleSpanProcessor,
    TracerProvider,
} from "@opentelemetry/sdk-trace";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
    event,
    RootSpanProcessor,
    ScrubbingExporter,
    withEvent,
} from "./event";

const exporter = new InMemorySpanExporter();

beforeAll(() => {
    context.setGlobalContextManager(
        new AsyncLocalStorageContextManager().enable(),
    );
    trace.setGlobalTracerProvider(
        new TracerProvider({
            spanProcessors: [
                new RootSpanProcessor(),
                new SimpleSpanProcessor({
                    exporter: new ScrubbingExporter(exporter),
                }),
            ],
        }),
    );
});
beforeEach(() => exporter.reset());

const tracer = () => trace.getTracer("test");
const root = () => {
    const roots = exporter
        .getFinishedSpans()
        .filter((s) => !s.parentSpanContext);
    expect(roots).toHaveLength(1);
    return roots[0];
};

describe("wide event", () => {
    it("event.set inside a child span writes to the root", async () => {
        await withEvent("cron test", { "app.cron.name": "test" }, async () => {
            tracer().startActiveSpan("child", (child) => {
                event.set({ "app.snipe.claim_count": 2 });
                child.end();
            });
        });
        expect(root().attributes).toMatchObject({
            "app.cron.name": "test",
            "app.snipe.claim_count": 2,
        });
    });

    it("a thrown error sets ERROR status, an exception event and error.type", async () => {
        await expect(
            withEvent("cron test", {}, async () => {
                throw new TypeError("boom");
            }),
        ).rejects.toThrow("boom");
        const span = root();
        expect(span.status.code).toBe(SpanStatusCode.ERROR);
        expect(span.attributes["error.type"]).toBe("TypeError");
        expect(span.events.map((e) => e.name)).toContain("exception");
    });

    it("rolls outbound HTTP client spans up onto the root", async () => {
        await withEvent("cron test", {}, async () => {
            for (let i = 0; i < 2; i++) {
                tracer()
                    .startSpan("GET", {
                        kind: SpanKind.CLIENT,
                        attributes: { "http.request.method": "GET" },
                    })
                    .end();
            }
        });
        expect(root().attributes["app.http_client.call_count"]).toBe(2);
        expect(root().attributes["app.http_client.duration_ms"]).toBeTypeOf(
            "number",
        );
    });

    it("scrubs query strings, client IP and non-allowlisted headers on export", async () => {
        await withEvent("cron test", {}, async () => {
            tracer()
                .startSpan("fetch GET https://x.test/a?token=secret", {
                    attributes: {
                        "url.full": "https://x.test/a?token=secret",
                        "url.query": "token=secret",
                        "client.address": "203.0.113.9",
                        "http.request.header.authorization": "Bearer x",
                        "http.request.header.user-agent": "curl",
                    },
                })
                .end();
        });
        const child = exporter
            .getFinishedSpans()
            .find((s) => s.parentSpanContext);
        expect(child?.name).toBe("fetch GET https://x.test/a");
        expect(child?.attributes).toEqual({
            "url.full": "https://x.test/a",
            "http.request.header.user-agent": "curl",
        });
        expect(child?.spanContext().traceId).toBe(root().spanContext().traceId);
    });

    it("redacts webhook tokens and the query in Next's duplicate span name", async () => {
        const hook = "https://discord.com/api/webhooks/123/s3cr3t-token";
        await withEvent("cron test", {}, async () => {
            tracer()
                .startSpan(`fetch POST ${hook}`, {
                    attributes: {
                        "http.url": hook,
                        "next.span_name": "fetch GET https://api.test/x?page=2",
                    },
                })
                .end();
        });
        const child = exporter
            .getFinishedSpans()
            .find((s) => s.parentSpanContext);
        const redacted = "https://discord.com/api/webhooks/123/[redacted]";
        expect(child?.name).toBe(`fetch POST ${redacted}`);
        expect(child?.attributes).toEqual({
            "http.url": redacted,
            "next.span_name": "fetch GET https://api.test/x",
        });
    });
});
