"use client";

import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { PageGrid, RailPanel } from "@/app/_components/page-layout";
import { PreferenceMatrix } from "@/app/_components/preference-matrix";
import type {
    DispatchEvent,
    DispatchPreferences,
} from "@/lib/marketing/preferences";
import type { DcCode, FamilyId } from "@/lib/schema";

type Status = "idle" | "submitting" | "ok" | "error";
type FeedbackStatus = "idle" | "submitting" | "ok" | "error";
type FeedbackReason =
    | ""
    | "too_many_emails"
    | "not_useful_anymore"
    | "wrong_alerts"
    | "just_testing"
    | "other";

const feedbackReasons: Array<{
    value: Exclude<FeedbackReason, "">;
    label: string;
}> = [
    { value: "too_many_emails", label: "Too many emails" },
    { value: "not_useful_anymore", label: "Not useful anymore" },
    { value: "wrong_alerts", label: "Wrong alerts" },
    { value: "just_testing", label: "Just testing" },
    { value: "other", label: "Other" },
];

const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

/** Rail readout: how many alerts the ticked groups wire up, and from what. */
export function alertsSummary(e: number, f: number, d: number) {
    return {
        count: e * f * d,
        line: `${plural(e, "event", "events")} × ${plural(f, "family", "families")} × ${plural(d, "datacentre", "datacentres")}`,
    };
}

type Props = {
    prefilledEmail: string;
    prefilledToken: string;
    emailLocked: boolean;
    initialPreferences: DispatchPreferences | null;
    preferenceLoadError: string | null;
    /** Opened from the account page: the email is the signed-in address. */
    fromAccount?: boolean;
};

export function UnsubscribeForm({
    prefilledEmail,
    prefilledToken,
    emailLocked,
    initialPreferences,
    preferenceLoadError,
    fromAccount = false,
}: Props) {
    const source = fromAccount
        ? "account"
        : emailLocked
          ? "email_link"
          : "manual_email";
    const [email, setEmail] = useState(prefilledEmail);
    const [events, setEvents] = useState<DispatchEvent[]>(
        initialPreferences?.events ?? [],
    );
    const [families, setFamilies] = useState<FamilyId[]>(
        initialPreferences?.families ?? [],
    );
    const [datacentres, setDatacentres] = useState<DcCode[]>(
        initialPreferences?.datacentres ?? [],
    );
    const [status, setStatus] = useState<Status>("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const [resultFullUnsubscribe, setResultFullUnsubscribe] = useState(true);
    const [feedbackReason, setFeedbackReason] = useState<FeedbackReason>("");
    const [feedbackNote, setFeedbackNote] = useState("");
    const [feedbackStatus, setFeedbackStatus] =
        useState<FeedbackStatus>("idle");
    const [feedbackErrorMsg, setFeedbackErrorMsg] = useState("");
    const emailId = useId();
    const errorId = useId();
    const feedbackReasonId = useId();
    const feedbackNoteId = useId();
    const feedbackErrorId = useId();

    const fullUnsubscribe =
        events.length === 0 ||
        families.length === 0 ||
        datacentres.length === 0;

    function focusEmail() {
        queueMicrotask(() => {
            document.getElementById(emailId)?.focus();
        });
    }

    function focusFeedbackReason() {
        queueMicrotask(() => {
            document.getElementById(feedbackReasonId)?.focus();
        });
    }

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        await submit(false);
    }

    /** everything: leave the list whatever is ticked (empty groups = full unsubscribe server-side). */
    async function submit(everything: boolean) {
        const sent = everything
            ? { events: [], families: [], datacentres: [] }
            : { events, families, datacentres };
        const isFull = everything || fullUnsubscribe;
        // a full leave does not need the current preferences
        if (!everything && preferenceLoadError && emailLocked) {
            setStatus("error");
            setErrorMsg(
                "Current preferences could not load. Try again in a minute.",
            );
            focusEmail();
            return;
        }
        setStatus("submitting");
        setErrorMsg("");

        try {
            const response = await fetch("/api/unsubscribe", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    email,
                    token: prefilledToken || undefined,
                    ...sent,
                }),
            });
            const body = (await response.json().catch(() => null)) as {
                error?: string;
                fullUnsubscribe?: boolean;
            } | null;

            if (!response.ok) {
                throw new Error(
                    body?.error ?? "Unsubscribe failed. Try again.",
                );
            }

            const didFullyUnsubscribe = body?.fullUnsubscribe ?? isFull;
            setResultFullUnsubscribe(didFullyUnsubscribe);
            setStatus("ok");
            posthog.identify(email, { email });
            posthog.capture(
                didFullyUnsubscribe
                    ? "dispatch_subscription_cancelled"
                    : "dispatch_preferences_updated",
                {
                    event_types_selected: sent.events.length,
                    server_families_selected: sent.families.length,
                    datacentres_selected: sent.datacentres.length,
                    alerts_wired:
                        sent.events.length *
                        sent.families.length *
                        sent.datacentres.length,
                    source,
                },
            );
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Unsubscribe failed. Try again.";
            setStatus("error");
            setErrorMsg(message);
            focusEmail();
            posthog.capture("unsubscribe_failed", { error: message });
        }
    }

    async function onFeedbackSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (!feedbackReason) {
            setFeedbackStatus("error");
            setFeedbackErrorMsg("Pick a reason.");
            focusFeedbackReason();
            return;
        }

        setFeedbackStatus("submitting");
        setFeedbackErrorMsg("");

        try {
            const response = await fetch("/api/unsubscribe/feedback", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    email,
                    token: prefilledToken || undefined,
                    reason: feedbackReason,
                    note: feedbackNote || undefined,
                }),
            });
            const body = (await response.json().catch(() => null)) as {
                error?: string;
            } | null;

            if (!response.ok) {
                throw new Error(body?.error ?? "Feedback failed. Try again.");
            }

            setFeedbackStatus("ok");
            posthog.identify(email, { email });
            posthog.capture("unsubscribe_feedback_submitted", {
                reason: feedbackReason,
                source,
            });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Feedback failed. Try again.";
            setFeedbackStatus("error");
            setFeedbackErrorMsg(message);
            focusFeedbackReason();
            posthog.capture("unsubscribe_feedback_failed", { error: message });
        }
    }

    if (status === "ok") {
        return (
            <output
                className="flex max-w-[720px] flex-col gap-6 pt-6 pb-12 font-sans text-base leading-[1.6]"
                aria-live="polite"
            >
                <p className="border border-hairline-strong bg-paper-raised px-4 py-3 text-ink">
                    {resultFullUnsubscribe ? (
                        <>
                            Done.{" "}
                            <span className="font-bold text-ink" translate="no">
                                {email}
                            </span>{" "}
                            has been removed from the list. No more dispatches
                            will arrive.
                        </>
                    ) : (
                        <>
                            Preferences updated for{" "}
                            <span className="font-bold text-ink" translate="no">
                                {email}
                            </span>
                            .
                        </>
                    )}
                </p>
                <p className="text-ink-soft">
                    Changed your mind? Resubscribe any time from the homepage.
                </p>

                {resultFullUnsubscribe ? (
                    feedbackStatus === "ok" ? (
                        <p className="text-ink-soft" aria-live="polite">
                            Thanks. That note was sent.
                        </p>
                    ) : (
                        <form
                            onSubmit={onFeedbackSubmit}
                            className="flex max-w-[42rem] flex-col gap-5 border-t border-hairline pt-5"
                            noValidate
                        >
                            <div className="flex flex-col gap-3">
                                <label
                                    htmlFor={feedbackReasonId}
                                    className="text-xs text-ink-soft"
                                >
                                    Why are you leaving?
                                </label>
                                <select
                                    id={feedbackReasonId}
                                    name="feedback_reason"
                                    required
                                    value={feedbackReason}
                                    onChange={(e) =>
                                        setFeedbackReason(
                                            e.target.value as FeedbackReason,
                                        )
                                    }
                                    disabled={feedbackStatus === "submitting"}
                                    aria-invalid={
                                        feedbackStatus === "error" || undefined
                                    }
                                    aria-describedby={
                                        feedbackStatus === "error"
                                            ? feedbackErrorId
                                            : undefined
                                    }
                                    className="max-w-[18rem] border-0 border-b-2 border-control-border bg-paper pb-2 font-mono text-sm text-ink focus:border-accent disabled:opacity-50"
                                >
                                    <option value="">Pick a reason…</option>
                                    {feedbackReasons.map((reason) => (
                                        <option
                                            key={reason.value}
                                            value={reason.value}
                                        >
                                            {reason.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <label
                                htmlFor={feedbackNoteId}
                                className="flex flex-col gap-1.5"
                            >
                                <span className="text-xs text-ink-soft">
                                    Note
                                </span>
                                <textarea
                                    id={feedbackNoteId}
                                    name="feedback_note"
                                    value={feedbackNote}
                                    onChange={(e) =>
                                        setFeedbackNote(e.target.value)
                                    }
                                    disabled={feedbackStatus === "submitting"}
                                    maxLength={500}
                                    rows={3}
                                    placeholder="Optional…"
                                    className="resize-y border-0 border-b-2 border-control-border bg-transparent pb-2 font-sans text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50"
                                />
                            </label>

                            {feedbackStatus === "error" && feedbackErrorMsg ? (
                                <p
                                    id={feedbackErrorId}
                                    role="alert"
                                    className="text-sm text-down"
                                >
                                    <span aria-hidden="true">✕ </span>
                                    {feedbackErrorMsg}
                                </p>
                            ) : null}

                            <button
                                type="submit"
                                disabled={feedbackStatus === "submitting"}
                                className="min-h-11 w-fit bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {feedbackStatus === "submitting"
                                    ? "Sending…"
                                    : "Send feedback"}
                            </button>
                        </form>
                    )
                ) : null}
            </output>
        );
    }

    const disabled = status === "submitting";
    const preferenceControlsDisabled = disabled || Boolean(preferenceLoadError);
    const summary = alertsSummary(
        events.length,
        families.length,
        datacentres.length,
    );

    return (
        <PageGrid
            narrow
            rail={
                <>
                    <RailPanel title="What you will get">
                        <p aria-live="polite">
                            <span className="font-mono text-xl font-semibold text-ink">
                                {summary.count}
                            </span>{" "}
                            {summary.count === 1 ? "alert" : "alerts"}
                        </p>
                        <p className="font-mono text-xs">{summary.line}</p>
                        <p>
                            {summary.count === 0
                                ? "Submitting now removes you from every dispatch."
                                : "Each alert is one event type for one family in one datacentre."}
                        </p>
                    </RailPanel>
                    <RailPanel title="After a full unsubscribe">
                        <p>
                            Radar asks one optional question about why, and
                            nothing else. Resubscribe any time from the
                            homepage.
                        </p>
                    </RailPanel>
                </>
            }
        >
            <form
                onSubmit={onSubmit}
                className="flex flex-col gap-6"
                noValidate
            >
                <label
                    htmlFor={emailId}
                    className="flex max-w-[480px] flex-col gap-1.5"
                >
                    <span className="text-xs text-ink-soft">Email address</span>
                    <input
                        id={emailId}
                        name="email"
                        type="email"
                        required
                        disabled={disabled || emailLocked}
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
                    {emailLocked ? (
                        <span className="text-xs text-ink-faint">
                            {fromAccount
                                ? "Your signed-in address."
                                : "From your unsubscribe link."}
                        </span>
                    ) : null}
                </label>

                {preferenceLoadError ? (
                    <p role="alert" className="text-sm text-down">
                        <span aria-hidden="true">✕ </span>
                        Current preferences could not load. Try again in a
                        minute.
                    </p>
                ) : null}

                <p className="max-w-[62ch] font-sans text-base leading-[1.55] text-ink-soft">
                    Tick choices to keep that stream of alerts. Clearing any
                    group entirely unsubscribes you from every dispatch.
                </p>

                <PreferenceMatrix
                    ruled
                    events={events}
                    families={families}
                    datacentres={datacentres}
                    onEventsChange={setEvents}
                    onFamiliesChange={setFamilies}
                    onDatacentresChange={setDatacentres}
                    disabled={preferenceControlsDisabled}
                />

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="submit"
                        disabled={disabled}
                        className="min-h-11 bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {disabled
                            ? "Working…"
                            : fullUnsubscribe
                              ? "Unsubscribe"
                              : "Update preferences"}
                    </button>
                    {fullUnsubscribe ? null : (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => submit(true)}
                            className="min-h-11 border border-hairline-strong px-4 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Unsubscribe from everything
                        </button>
                    )}
                </div>

                {status === "error" && errorMsg ? (
                    <p id={errorId} role="alert" className="text-sm text-down">
                        <span aria-hidden="true">✕ </span>
                        {errorMsg}
                    </p>
                ) : null}

                {emailLocked ? null : (
                    <p className="max-w-[60ch] font-sans text-base leading-[1.55] text-ink-soft">
                        Enter the email address you subscribed with. You only
                        need this manual step if you arrived here without
                        clicking the unsubscribe link in a recent dispatch.
                    </p>
                )}
            </form>
        </PageGrid>
    );
}
