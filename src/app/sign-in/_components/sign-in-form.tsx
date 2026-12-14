"use client";

import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { z } from "zod";
import { TurnstileWidget } from "@/app/_components/turnstile-widget";
import { withAnonId } from "@/lib/analytics-consent";
import { authClient } from "@/lib/auth/client";

type Status = "idle" | "sending" | "sent" | "error";

export function SignInForm({
    returnTo,
    linkError,
}: {
    returnTo: string;
    linkError: string | null;
}) {
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<Status>(linkError ? "error" : "idle");
    const [error, setError] = useState(linkError ?? "");
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const [turnstileReset, setTurnstileReset] = useState(0);
    const emailId = useId();
    const errorId = useId();
    const needsCaptcha = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const address = email.trim().toLowerCase();
        const problem = !z.email().safeParse(address).success
            ? "Enter a valid email address."
            : needsCaptcha && !turnstileToken
              ? "Complete the bot check first."
              : null;
        if (problem) {
            setStatus("error");
            setError(problem);
            return;
        }
        setStatus("sending");
        // Only a consented browser has a stable anonymous id worth linking.
        const callbackURL =
            posthog.get_explicit_consent_status() === "granted"
                ? withAnonId(returnTo, posthog.get_distinct_id())
                : returnTo;
        const result = await authClient.signIn
            .magicLink(
                {
                    email: address,
                    callbackURL,
                    newUserCallbackURL: callbackURL,
                    errorCallbackURL: `/sign-in?error=link&next=${encodeURIComponent(returnTo)}`,
                },
                turnstileToken
                    ? { headers: { "x-captcha-response": turnstileToken } }
                    : undefined,
            )
            .catch(() => null);
        const error = result ? result.error : { message: undefined };
        if (error) {
            setStatus("error");
            setError(
                result
                    ? (error.message ?? "Could not send the link. Try again.")
                    : "Could not reach Radar. Check your connection and try again.",
            );
            setTurnstileToken(null);
            setTurnstileReset((n) => n + 1);
            return;
        }
        setStatus("sent");
        posthog.capture("auth_magic_link_requested");
    }

    if (status === "sent") {
        return (
            <output
                aria-live="polite"
                className="block border border-hairline-strong bg-paper-raised px-4 py-3 text-base leading-[1.6] text-ink"
            >
                Check{" "}
                <span className="font-bold" translate="no">
                    {email.trim().toLowerCase()}
                </span>{" "}
                for a sign-in link. It expires in 15 minutes.
            </output>
        );
    }

    const sending = status === "sending";
    return (
        <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
            <label htmlFor={emailId} className="flex flex-col gap-1.5">
                <span className="text-xs text-ink-soft">Email address</span>
                <input
                    id={emailId}
                    name="email"
                    type="email"
                    required
                    disabled={sending}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com…"
                    autoComplete="email"
                    spellCheck={false}
                    aria-invalid={status === "error" || undefined}
                    aria-describedby={status === "error" ? errorId : undefined}
                    className="border-0 border-b-2 border-control-border bg-transparent pb-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50"
                />
            </label>
            <TurnstileWidget
                onToken={setTurnstileToken}
                resetSignal={turnstileReset}
            />
            <div>
                <button
                    type="submit"
                    disabled={sending}
                    className="min-h-11 bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {sending ? "Sending…" : "Email me a sign-in link"}
                </button>
            </div>
            {status === "error" && error ? (
                <p id={errorId} role="alert" className="text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </form>
    );
}
