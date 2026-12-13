import { noticeHtml } from "@/emails/html";
import { hasResendEmailConfig, sendDispatch } from "@/lib/email/send";

export async function sendAuthEmail(input: {
    to: string;
    subject: string;
    action: string;
    intro: string;
    url: string;
}) {
    if (!hasResendEmailConfig()) {
        // Local dev without Resend: the link is the whole point, so print it.
        console.info(`[auth] ${input.subject} for ${input.to}: ${input.url}`);
        return;
    }
    await sendDispatch({
        to: input.to,
        subject: input.subject,
        html: await noticeHtml(input),
        tags: [{ name: "kind", value: "auth" }],
    });
}
