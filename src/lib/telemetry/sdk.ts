import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import {
    defaultResource,
    detectResources,
    resourceAttributesEnvDetector,
    resourceFromAttributes,
    serviceNameEnvDetector,
} from "@opentelemetry/resources";
import { BatchSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { RootSpanProcessor, ScrubbingExporter } from "./event";

/**
 * Starts tracing when OTEL_EXPORTER_OTLP_ENDPOINT (or the _TRACES_ variant) is set; otherwise returns null
 * and spans stay no-ops. The exporter reads the endpoint and OTEL_EXPORTER_OTLP_HEADERS itself; the resource reads
 * OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES.
 */
export function startTelemetry(serviceName: string) {
    const { OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_EXPORTER_OTLP_TRACES_ENDPOINT } =
        process.env;
    if (!OTEL_EXPORTER_OTLP_ENDPOINT && !OTEL_EXPORTER_OTLP_TRACES_ENDPOINT)
        return null;

    const version = process.env.SOURCE_COMMIT; // Coolify build commit, when exposed
    const resource = defaultResource()
        .merge(
            resourceFromAttributes({
                "service.name": serviceName,
                ...(version ? { "service.version": version } : {}),
            }),
        )
        .merge(
            detectResources({
                detectors: [
                    serviceNameEnvDetector,
                    resourceAttributesEnvDetector,
                ],
            }),
        );

    const provider = new TracerProvider({
        resource,
        spanLimits: {
            attributeCountLimit: 512,
            attributeValueLengthLimit: 2048,
        },
        spanProcessors: [
            new RootSpanProcessor(),
            new BatchSpanProcessor({
                exporter: new ScrubbingExporter(new OTLPTraceExporter()),
                // Short delay: Next exits on SIGTERM without waiting for a flush.
                scheduledDelayMillis: 1000,
            }),
        ],
    });
    context.setGlobalContextManager(
        new AsyncLocalStorageContextManager().enable(),
    );
    trace.setGlobalTracerProvider(provider);
    return provider;
}
