"use client";

import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth/client";
import { useDispatchPrefStore } from "@/lib/marketing/dispatch-pref-store";
import { PreferenceMatrix } from "./preference-matrix";
import { TurnstileWidget } from "./turnstile-widget";

type Status = "idle" | "submitting" | "ok" | "error";

// First reason the form can't be sent, in on-screen order. Null when it can.
export function subscribeProblem(input: {
    email: string;
    events: readonly string[];
    families: readonly string[];
    datacentres: readonly string[];
    turnstileToken: string | null;
}): string | null {
    if (input.events.length === 0) return "Pick at least one type of event.";
    if (input.families.length === 0) return "Pick at least one server family.";
    if (input.datacentres.length === 0) return "Pick at least one datacentre.";
    // Same check as /api/subscribe; catching it here keeps the Turnstile token.
    if (!z.email().safeParse(input.email.trim()).success)
        return "Enter a valid email address.";
    if (!input.turnstileToken) return "Complete the bot check first.";
    return null;
}

export function SubscribeForm() {
    const [typedEmail, setEmail] = useState("");
    // Signed in: subscribe the account address; the input shows it, locked.
    const sessionEmail = authClient.useSession().data?.user.email;
    const email = sessionEmail ?? typedEmail;
    // The address actually sent; the session can resolve mid-request and change `email`.
    const [sentEmail, setSentEmail] = useState("");
    const events = useDispatchPrefStore((s) => s.events);
    const families = useDispatchPrefStore((s) => s.families);
    const datacentres = useDispatchPrefStore((s) => s.datacentres);
    const setEvents = useDispatchPrefStore((s) => s.setEvents);
    const setFamilies = useDispatchPrefStore((s) => s.setFamilies);
    const setDatacentres = useDispatchPrefStore((s) => s.setDatacentres);
    const lock = useDispatchPrefStore((s) => s.lock);
    const [status, setStatus] = useState<Status>("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const [turnstileReset, setTurnstileReset] = useState(0);
    const emailId = useId();
    const errorId = useId();
    const wiredId = useId();

    function focusEmail() {
        queueMicrotask(() => {
            document.getElementById(emailId)?.focus();
        });
    }

    function fail(message: string) {
        setStatus("error");
        setErrorMsg(message);
        posthog.capture("subscribe_failed", { error: message });
    }

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const problem = subscribeProblem({
            email,
            events,
            families,
            datacentres,
            turnstileToken,
        });
        if (problem) {
            fail(problem);
            if (problem.includes("email")) focusEmail();
            return;
        }
        setStatus("submitting");
        setErrorMsg("");
        const sent = email.trim();
        setSentEmail(sent);

        try {
            const response = await fetch("/api/subscribe", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    email: sent,
                    events,
                    families,
                    datacentres,
                    turnstileToken,
                }),
            });
            const body = (await response.json().catch(() => null)) as {
                error?: string;
            } | null;

            if (!response.ok) {
                throw new Error(
                    body?.error ?? "Subscription failed. Try again.",
                );
            }

            setStatus("ok");
            lock();
            posthog.identify(sent, { email: sent });
            posthog.capture("dispatch_subscription_created", {
                event_types_selected: events.length,
                server_families_selected: families.length,
                datacentres_selected: datacentres.length,
                alerts_wired:
                    events.length * families.length * datacentres.length,
            });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Subscription failed. Try again.";
            setStatus("error");
            setErrorMsg(message);
            setTurnstileToken(null);
            setTurnstileReset((n) => n + 1);
            focusEmail();
            posthog.capture("subscribe_failed", { error: message });
        }
    }

    if (status === "ok") {
        const wantsSoldOut = events.includes("soldout");
        const wantsRestock = events.includes("restock");
        const eventCopy =
            wantsSoldOut && wantsRestock
                ? "a server type goes sold out or returns to stock"
                : wantsSoldOut
                  ? "a server type goes sold out"
                  : "a server type returns to stock";

        return (
            <output
                className="flex flex-col gap-3 font-sans text-base leading-[1.6]"
                aria-live="polite"
            >
                <p className="text-ink">
                    Thanks.{" "}
                    <span className="font-mono text-ink" translate="no">
                        {sentEmail}
                    </span>{" "}
                    is on the list. A short note will land when {eventCopy}.
                </p>
                <p className="text-ink-soft">
                    Resend manages the address and preferences. Unsubscribe with
                    the link in any dispatch.
                </p>
                <p className="text-ink-soft">
                    Watching{" "}
                    {families.map((family) => family.toUpperCase()).join(", ")}{" "}
                    in {datacentres.join(", ")}.
                </p>
            </output>
        );
    }

    const submitting = status === "submitting";
    const wired = events.length * families.length * datacentres.length;

    return (
        <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
            <PreferenceMatrix
                events={events}
                families={families}
                datacentres={datacentres}
                onEventsChange={setEvents}
                onFamiliesChange={setFamilies}
                onDatacentresChange={setDatacentres}
                disabled={submitting}
            />

            <TurnstileWidget
                onToken={setTurnstileToken}
                resetSignal={turnstileReset}
            />

            <p
                id={wiredId}
                className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-hairline pt-3 text-xs text-ink-soft"
            >
                <span>
                    <span className="font-mono text-ink">{wired}</span> alert
                    {wired === 1 ? "" : "s"} selected
                </span>
                <span>
                    {events.length} event{events.length === 1 ? "" : "s"} ·{" "}
                    {families.length} famil{families.length === 1 ? "y" : "ies"}{" "}
                    · {datacentres.length} datacentre
                    {datacentres.length === 1 ? "" : "s"}
                </span>
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label
                    htmlFor={emailId}
                    className="flex min-w-0 flex-1 flex-col gap-1.5"
                >
                    <span className="text-xs text-ink-soft">Email address</span>
                    <input
                        id={emailId}
                        name="email"
                        type="email"
                        required
                        disabled={submitting || Boolean(sessionEmail)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com…"
                        autoComplete="email"
                        spellCheck={false}
                        aria-invalid={status === "error" || undefined}
                        aria-describedby={
                            status === "error" ? errorId : undefined
                        }
                        className="border-0 border-b-2 border-control-border bg-transparent pb-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50"
                    />
                    {sessionEmail ? (
                        <span className="text-xs text-ink-faint">
                            Your signed-in address.{" "}
                            <a
                                href="/account/dispatches"
                                className="underline underline-offset-4 hover:text-accent"
                            >
                                Manage your alerts
                            </a>
                        </span>
                    ) : null}
                </label>
                <button
                    type="submit"
                    disabled={submitting}
                    aria-describedby={wiredId}
                    className="min-h-11 bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {submitting ? "Subscribing…" : "Subscribe"}
                </button>
            </div>

            {status === "error" && errorMsg ? (
                <p id={errorId} role="alert" className="text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {errorMsg}
                </p>
            ) : null}

            <p className="max-w-[60ch] font-sans text-base leading-[1.55] text-ink-soft">
                Resend manages the address and preferences. Product analytics
                via PostHog. Unsubscribe with the link in any dispatch.
            </p>
        </form>
    );
}
