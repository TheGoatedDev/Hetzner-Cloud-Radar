export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        const { startTelemetry } = await import("./src/lib/telemetry/sdk");
        startTelemetry("hetzner-cloud-radar-web");
    }
}
