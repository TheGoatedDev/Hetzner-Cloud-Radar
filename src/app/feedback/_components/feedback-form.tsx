"use client";

import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { PageGrid, RailPanel } from "@/app/_components/page-layout";
import type { FeedbackSource } from "@/lib/feedback/input";
import type { FeedbackStatus } from "@/lib/feedback/store";

type Status = "idle" | "submitting" | "saved" | "deleted" | "error";

const ratings = [
    { value: 1, label: "Poor" },
    { value: 2, label: "Meh" },
    { value: 3, label: "Fine" },
    { value: 4, label: "Good" },
    { value: 5, label: "Great" },
] as const;

export const STATUS_COPY: Record<FeedbackStatus, string> = {
    private: "Private. Only Radar sees it.",
    pending: "Waiting for approval before it shows on the reviews page.",
    published: "Published on the reviews page.",
    not_published: "Not published. Edit it and send again to resubmit.",
};

export type ExistingFeedback = {
    rating: number;
    note: string | null;
    displayName: string | null;
    public: boolean;
    status: FeedbackStatus;
    /** An approved older version is still live while this one waits. */
    olderVersionLive: boolean;
};

/** First reason the form can't be sent. Null when it can. */
export function feedbackProblem(input: {
    rating: number | null;
}): string | null {
    if (!input.rating) return "Pick a rating.";
    return null;
}

type Props = {
    feedbackKey?: string;
    from?: FeedbackSource;
    serverType?: string;
    region?: string;
    existing: ExistingFeedback | null;
};

export function FeedbackForm({
    feedbackKey,
    from,
    serverType,
    region,
    existing,
}: Props) {
    const [rating, setRating] = useState<number | null>(
        existing?.rating ?? null,
    );
    const [note, setNote] = useState(existing?.note ?? "");
    const [displayName, setDisplayName] = useState(existing?.displayName ?? "");
    const [isPublic, setIsPublic] = useState(existing?.public ?? false);
    const [status, setStatus] = useState<Status>("idle");
    const [savedStatus, setSavedStatus] = useState<FeedbackStatus | null>(null);
    const [errorMsg, setErrorMsg] = useState("");
    const noteId = useId();
    const nameId = useId();
    const publicId = useId();
    const errorId = useId();

    async function send(method: "POST" | "DELETE", body: object) {
        const response = await fetch("/api/feedback", {
            method,
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({ key: feedbackKey, ...body }),
        });
        const json = (await response.json().catch(() => null)) as {
            error?: string;
            status?: FeedbackStatus;
        } | null;
        if (!response.ok) {
            throw new Error(json?.error ?? "Feedback failed. Try again.");
        }
        return json;
    }

    function fail(error: unknown) {
        const message =
            error instanceof Error
                ? error.message
                : "Feedback failed. Try again.";
        setStatus("error");
        setErrorMsg(message);
        posthog.capture("feedback_failed", { error: message });
    }

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const problem = feedbackProblem({ rating });
        if (problem) {
            setStatus("error");
            setErrorMsg(problem);
            return;
        }
        setStatus("submitting");
        setErrorMsg("");
        try {
            const json = await send("POST", {
                rating,
                note: note || undefined,
                displayName: displayName || undefined,
                public: isPublic,
                from,
                serverType,
                region,
            });
            setSavedStatus(json?.status ?? null);
            setStatus("saved");
        } catch (error) {
            fail(error);
        }
    }

    async function onDelete() {
        if (!window.confirm("Delete your feedback? This cannot be undone.")) {
            return;
        }
        setStatus("submitting");
        setErrorMsg("");
        try {
            await send("DELETE", {});
            setStatus("deleted");
        } catch (error) {
            fail(error);
        }
    }

    if (status === "saved" || status === "deleted") {
        return (
            <output
                className="flex max-w-[720px] flex-col gap-4 pt-6 pb-12 font-sans text-base leading-[1.6]"
                aria-live="polite"
            >
                <p className="border border-hairline-strong bg-paper-raised px-4 py-3 text-ink">
                    {status === "deleted"
                        ? "Deleted. Radar no longer holds your feedback."
                        : existing
                          ? "Thanks. Your feedback was updated."
                          : "Thanks. Your feedback was sent."}
                </p>
                {savedStatus ? (
                    <p className="text-ink-soft">{STATUS_COPY[savedStatus]}</p>
                ) : null}
                <p className="text-ink-soft">
                    Open the same link again any time to change it.
                </p>
            </output>
        );
    }

    const submitting = status === "submitting";

    return (
        <PageGrid
            narrow
            rail={
                existing ? (
                    <RailPanel title="Your feedback">
                        <p>{STATUS_COPY[existing.status]}</p>
                        {existing.olderVersionLive ? (
                            <p>Your approved version stays up until then.</p>
                        ) : null}
                    </RailPanel>
                ) : (
                    <RailPanel title="One review per email">
                        <p>
                            Come back through the same link to change or delete
                            it. Public reviews show after a person approves
                            them.
                        </p>
                    </RailPanel>
                )
            }
        >
            <form
                onSubmit={onSubmit}
                className="flex flex-col gap-6"
                noValidate
            >
                {existing ? (
                    <h2 className="text-lg font-bold text-ink">
                        Update your feedback
                    </h2>
                ) : null}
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

                <label
                    htmlFor={publicId}
                    className="flex cursor-pointer items-start gap-3 text-sm text-ink"
                >
                    <input
                        id={publicId}
                        type="checkbox"
                        checked={isPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        disabled={submitting}
                        className="mt-1 size-4 accent-accent"
                    />
                    <span>
                        Show publicly on the reviews page
                        <span className="block text-xs text-ink-soft">
                            Shown after approval. Untick any time to hide it at
                            once. Your email is never shown.
                        </span>
                    </span>
                </label>

                {isPublic ? (
                    <label htmlFor={nameId} className="flex flex-col gap-1.5">
                        <span className="text-xs text-ink-soft">
                            Display name
                        </span>
                        <input
                            id={nameId}
                            name="displayName"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            disabled={submitting}
                            maxLength={40}
                            autoComplete="nickname"
                            placeholder="Anonymous…"
                            className="max-w-[18rem] border-0 border-b-2 border-control-border bg-transparent pb-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50"
                        />
                    </label>
                ) : null}

                {status === "error" && errorMsg ? (
                    <p id={errorId} role="alert" className="text-sm text-down">
                        <span aria-hidden="true">✕ </span>
                        {errorMsg}
                    </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-4">
                    <button
                        type="submit"
                        disabled={submitting}
                        className="min-h-11 w-fit bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting
                            ? "Sending…"
                            : existing
                              ? "Update feedback"
                              : "Send feedback"}
                    </button>
                    {existing ? (
                        <button
                            type="button"
                            onClick={onDelete}
                            disabled={submitting}
                            className="min-h-11 text-sm text-ink-soft underline underline-offset-4 hover:text-down disabled:opacity-50"
                        >
                            Delete my feedback
                        </button>
                    ) : null}
                </div>
            </form>
        </PageGrid>
    );
}
