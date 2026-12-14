import { AwsClient } from "aws4fetch";
import { getArchiveEnv } from "@/env";
import type { ArchiveStore } from "./archive";

const DOWNLOAD_URL_TTL_SECONDS = 300;

/** S3 store for the archive bucket (path-style URLs), or null when not configured. */
export function getArchiveStore() {
    const env = getArchiveEnv();
    if (!env) return null;
    const client = new AwsClient({
        accessKeyId: env.accessKeyId,
        secretAccessKey: env.secretAccessKey,
        region: env.region,
        service: "s3",
    });
    const objectUrl = (key: string) =>
        `${env.endpoint.replace(/\/$/, "")}/${env.bucket}/${env.prefix}${key}`;

    return {
        async put(key, body) {
            const res = await client.fetch(objectUrl(key), {
                method: "PUT",
                body: body as BodyInit,
                headers: { "content-type": "application/gzip" },
            });
            if (!res.ok) {
                throw new Error(`Archive upload ${key} failed: ${res.status}`);
            }
        },
        /** Short-lived presigned GET; the bucket itself stays private. */
        async downloadUrl(key: string) {
            const url = new URL(objectUrl(key));
            url.searchParams.set(
                "X-Amz-Expires",
                String(DOWNLOAD_URL_TTL_SECONDS),
            );
            url.searchParams.set(
                "response-content-disposition",
                `attachment; filename="${key.replaceAll("/", "-")}"`,
            );
            const signed = await client.sign(url, {
                method: "GET",
                aws: { signQuery: true },
            });
            return signed.url;
        },
    } satisfies ArchiveStore & { downloadUrl(key: string): Promise<string> };
}
