"use client";

import { useEffect, useState } from "react";
import {
    DispatchList,
    eventsAfter,
    monthKey,
} from "@/app/_components/dispatch-list";
import { dispatchDate, type StockEvent } from "@/lib/schema";

type State =
    | { status: "loading" }
    | { status: "error" }
    | { status: "done"; events: StockEvent[] };

/** Appends the rows after `lastShown` from /api/dispatches, so the page HTML only carries the first few. */
export function OlderDispatches({
    lastShown,
    shownIds,
    monthCounts,
}: {
    lastShown: StockEvent;
    shownIds: string[];
    monthCounts: Record<string, number>;
}) {
    const [state, setState] = useState<State>({ status: "loading" });

    useEffect(() => {
        // A #dispatch-id link to an older row has no target until the rows arrive.
        const rawHash = window.location.hash;
        let hash = "";
        try {
            hash = decodeURIComponent(rawHash.slice(1));
        } catch {
            // Malformed fragment such as #%: ignore it, still load the rows.
        }
        const pendingHash = hash && !document.getElementById(hash) ? hash : "";
        let cancelled = false;

        fetch("/api/dispatches")
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json() as Promise<{ events: StockEvent[] }>;
            })
            .then(({ events }) => {
                if (cancelled) return;
                setState({
                    status: "done",
                    events: eventsAfter(events, lastShown, new Set(shownIds)),
                });
                if (pendingHash)
                    requestAnimationFrame(() => {
                        // The user may have followed another link meanwhile.
                        if (window.location.hash === rawHash)
                            document
                                .getElementById(pendingHash)
                                ?.scrollIntoView();
                    });
            })
            .catch(() => {
                if (!cancelled) setState({ status: "error" });
            });

        return () => {
            cancelled = true;
        };
    }, [lastShown, shownIds]);

    if (state.status === "done") {
        if (state.events.length === 0) return null;
        const date = dispatchDate(lastShown);
        return (
            <DispatchList
                events={state.events}
                groupByMonth
                asAnchors
                monthCounts={monthCounts}
                continuesMonth={date ? monthKey(date) : undefined}
            />
        );
    }

    return (
        <output className="block pt-6 text-sm text-ink-soft">
            {state.status === "loading" ? (
                "Loading older dispatches…"
            ) : (
                <>
                    Couldn't load older dispatches.{" "}
                    <a
                        href="/feed.atom"
                        className="underline decoration-hairline-strong underline-offset-4 hover:text-accent"
                    >
                        Read them in the Atom feed
                    </a>
                    .
                </>
            )}
        </output>
    );
}
