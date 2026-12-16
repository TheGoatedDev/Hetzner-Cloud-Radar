import { noticeHtml } from "../../src/emails/html";
import type { Db } from "../../src/lib/db/client";
import { hasResendEmailConfig, sendDispatch } from "../../src/lib/email/send";
import { emailReviews } from "../../src/lib/feedback/store";
import { SITE_URL } from "../../src/lib/site";
import { formatCandidate } from "../../src/lib/snipes/form";
import type { SnipeNotice } from "./tick";

export function noticeEmail(n: SnipeNotice) {
    const where = n.candidate ? formatCandidate(n.candidate) : "";
    switch (n.kind) {
        case "sighting":
            return {
                subject: `${where} is in stock`,
                intro: `Your dry-run snipe ${n.snipeName} saw ${where} in stock. Dry runs create nothing.`,
                details: [{ label: "Type", value: where }],
            };
        case "invalid":
            return {
                subject: `Snipe ${n.snipeName} is invalid`,
                intro: "Radar checked this snipe against your Hetzner project and cannot run it. Fix the problem in Hetzner, then retry the snipe.",
                details: [{ label: "Reason", value: n.detail ?? "" }],
            };
        case "claim":
            return {
                subject: `Created ${n.server} on ${where}`,
                intro: `Your snipe ${n.snipeName} created a server in your Hetzner project. Hetzner bills it from now on.`,
                details: [
                    { label: "Server", value: n.server ?? "" },
                    { label: "Type", value: where },
                    ...(n.ipv4 ? [{ label: "IPv4", value: n.ipv4 }] : []),
                    ...(n.ipv6 ? [{ label: "IPv6", value: n.ipv6 }] : []),
                ],
            };
        case "fulfilled":
            return {
                subject: `Snipe ${n.snipeName} is fulfilled`,
                intro: "Every server this snipe asked for now exists. Radar has stopped watching for it.",
                details: [],
            };
        case "fatal":
            return {
                subject: `Snipe ${n.snipeName} stopped`,
                intro: "Hetzner refused to create a server for this snipe, and retrying will not fix it. Radar paused the snipe.",
                details: [{ label: "Reason", value: n.detail ?? "" }],
            };
    }
}

export async function sendNotice(n: SnipeNotice, db?: Db): Promise<void> {
    const email = noticeEmail(n);
    if (!hasResendEmailConfig()) {
        console.info(`[notice] ${n.to}: ${email.subject}`);
        return;
    }
    await sendDispatch({
        to: n.to,
        subject: email.subject,
        html: await noticeHtml({
            ...email,
            action: "Open your snipes",
            url: `${SITE_URL}/snipes`,
            feedbackFor: n.kind === "fulfilled" ? n.to : undefined,
            reviews:
                n.kind === "fulfilled" && db
                    ? await emailReviews(db)
                    : undefined,
        }),
        tags: [{ name: "kind", value: `snipe-${n.kind}` }],
    });
}

export async function sendPurgeNotice(c: {
    name: string;
    email: string;
}): Promise<void> {
    const subject = `Deleted the token for ${c.name}`;
    const intro =
        "No snipe used this Hetzner connection for 7 days, so Radar deleted its API token. Add it again when you start a new snipe. You can also delete the token in the Hetzner Console.";
    if (!hasResendEmailConfig()) {
        console.info(`[notice] ${c.email}: ${subject}`);
        return;
    }
    await sendDispatch({
        to: c.email,
        subject,
        html: await noticeHtml({
            subject,
            intro,
            action: "Open connections",
            url: `${SITE_URL}/account/connections`,
        }),
        tags: [{ name: "kind", value: "connection-purged" }],
    });
}
