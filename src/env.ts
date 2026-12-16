function must(name: string) {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set`);
    return value;
}

export function getHetznerEnv() {
    return { HETZNER_API_TOKEN: must("HETZNER_API_TOKEN") };
}

export function getResendEnv() {
    return {
        RESEND_API_KEY: must("RESEND_API_KEY"),
        RESEND_FROM_EMAIL:
            process.env.RESEND_FROM_EMAIL ?? "dispatches@hetzner.thegoated.dev",
        RESEND_MARKETING_SEGMENT_ID: process.env.RESEND_MARKETING_SEGMENT_ID,
    };
}

export function getUnsubscribeEnv() {
    return { UNSUBSCRIBE_SECRET: must("UNSUBSCRIBE_SECRET") };
}

export function getDiscordEnv() {
    return {
        DISCORD_UNSUBSCRIBE_FEEDBACK_WEBHOOK_URL:
            process.env.DISCORD_UNSUBSCRIBE_FEEDBACK_WEBHOOK_URL,
        /** Optional; falls back to the unsubscribe webhook. */
        DISCORD_FEEDBACK_WEBHOOK_URL: process.env.DISCORD_FEEDBACK_WEBHOOK_URL,
    };
}

/** Signs feedback links (email JWTs) and moderation links. Web app and worker. */
export function getFeedbackEnv() {
    return { FEEDBACK_JWT_SECRET: must("FEEDBACK_JWT_SECRET") };
}

export function getTurnstileEnv() {
    return {
        TURNSTILE_SECRET_KEY: must("TURNSTILE_SECRET_KEY"),
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: must("NEXT_PUBLIC_TURNSTILE_SITE_KEY"),
    };
}

/** Archive bucket (S3-compatible). Null when any value is unset: archiving and pruning then pause. */
export function getArchiveEnv() {
    const env = {
        endpoint: process.env.ARCHIVE_S3_ENDPOINT,
        region: process.env.ARCHIVE_S3_REGION,
        bucket: process.env.ARCHIVE_S3_BUCKET,
        accessKeyId: process.env.ARCHIVE_S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.ARCHIVE_S3_SECRET_ACCESS_KEY,
    };
    if (!Object.values(env).every(Boolean)) return null;
    // Optional key prefix, so the archive can share a bucket (e.g. Coolify backups).
    const prefix = (process.env.ARCHIVE_S3_PREFIX ?? "").replace(
        /^\/+|\/+$/g,
        "",
    );
    return {
        ...(env as { [K in keyof typeof env]: string }),
        prefix: prefix ? `${prefix}/` : "",
    };
}
