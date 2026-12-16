"use client";

import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { PageGrid } from "@/app/_components/page-layout";
import { TurnstileWidget } from "@/app/_components/turnstile-widget";
import type { FeedbackSource } from "@/lib/marketing/feedback";

type Status = "idle" | "submitting" | "ok" | "error";

const ratings = [
    { value: 1, label: "Poor" },
    { value: 2, label: "Meh" },
    { value: 3, label: "Fine" },
    { value: 4, label: "Good" },
    { value: 5, label: "Great" },
] as const;

/** First reason the form can't be sent. Null when it can. */
export function feedbackProblem(input: {
    rating: number | null;
    turnstileToken: string | null;
}): string | null {
    if (!input.rating) return "Pick a rating.";
    if (!input.turnstileToken) return "Complete the bot check first.";
    return null;
}

export function FeedbackForm({ from }: { from?: FeedbackSource }) {
    const [rating, setRating] = useState<number | null>(null);
    const [note, setNote] = useState("");
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const [turnstileReset, setTurnstileReset] = useState(0);
    const [status, setStatus] = useState<Status>("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const noteId = useId();
    const errorId = useId();

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const problem = feedbackProblem({ rating, turnstileToken });
        if (problem) {
            setStatus("error");
            setErrorMsg(problem);
            return;
        }

        setStatus("submitting");
        setErrorMsg("");

        try {
            const response = await fetch("/api/feedback", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    rating,
                    note: note || undefined,
                    from,
                    turnstileToken,
                }),
            });
            const body = (await response.json().catch(() => null)) as {
                error?: string;
            } | null;

            if (!response.ok) {
                throw new Error(body?.error ?? "Feedback failed. Try again.");
            }

            setStatus("ok");
            posthog.capture("feedback_submitted", {
                rating,
                has_note: Boolean(note.trim()),
                source: from ?? "direct",
            });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Feedback failed. Try again.";
            setStatus("error");
            setErrorMsg(message);
            // Turnstile tokens are single use.
            setTurnstileToken(null);
            setTurnstileReset((n) => n + 1);
            posthog.capture("feedback_failed", { error: message });
        }
    }

    if (status === "ok") {
        return (
            <output
                className="flex max-w-[720px] flex-col gap-6 pt-6 pb-12 font-sans text-base leading-[1.6]"
                aria-live="polite"
            >
                <p className="border border-hairline-strong bg-paper-raised px-4 py-3 text-ink">
                    Thanks. Your feedback was sent.
                </p>
            </output>
        );
    }

    const submitting = status === "submitting";

    return (
        <PageGrid narrow>
            <form
                onSubmit={onSubmit}
                className="flex flex-col gap-6"
                noValidate
            >
                <fieldset
                    className="flex flex-col gap-3"
                    aria-describedby={status === "error" ? errorId : undefined}
                >
                    <legend className="mb-3 text-xs text-ink-soft">
                        How useful is Radar to you?
                    </legend>
                    <div className="flex flex-wrap gap-2">
                        {ratings.map((r) => (
                            <label
                                key={r.value}
                                className="flex min-h-11 cursor-pointer items-center gap-2 border border-control-border px-4 py-2 font-mono text-sm text-ink has-checked:border-accent has-checked:bg-paper-raised has-focus-visible:outline-2 has-focus-visible:outline-accent"
                            >
                                <input
                                    type="radio"
                                    name="rating"
                                    value={r.value}
                                    checked={rating === r.value}
                                    onChange={() => setRating(r.value)}
                                    disabled={submitting}
                                    className="accent-accent"
                                />
                                {r.value} · {r.label}
                            </label>
                        ))}
                    </div>
                </fieldset>

                <label htmlFor={noteId} className="flex flex-col gap-1.5">
                    <span className="text-xs text-ink-soft">
                        What should change?
                    </span>
                    <textarea
                        id={noteId}
                        name="note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        disabled={submitting}
                        maxLength={1000}
                        rows={4}
                        placeholder="Optional…"
                        className="resize-y border-0 border-b-2 border-control-border bg-transparent pb-2 font-sans text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50"
                    />
                </label>

                <TurnstileWidget
                    onToken={setTurnstileToken}
                    resetSignal={turnstileReset}
                />

                {status === "error" && errorMsg ? (
                    <p id={errorId} role="alert" className="text-sm text-down">
                        <span aria-hidden="true">✕ </span>
                        {errorMsg}
                    </p>
                ) : null}

                <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-11 w-fit bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {submitting ? "Sending…" : "Send feedback"}
                </button>
            </form>
        </PageGrid>
    );
}
