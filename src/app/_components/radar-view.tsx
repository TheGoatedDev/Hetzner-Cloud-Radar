import type { AvailabilityReadModel } from "@/lib/availability/read-model";
import { DCS, type Stock } from "@/lib/schema";
import { AvailabilityMatrix, tallyByDc } from "./availability-matrix";
import { MatrixControls } from "./matrix-controls";
import { RecentDispatches } from "./recent-dispatches";
import { type ReviewSummary, ReviewsPanel } from "./reviews-panel";
import { Legend } from "./sections/legend";
import { Masthead } from "./sections/masthead";
import { PageFooter } from "./sections/page-footer";
import { RightNow } from "./sections/right-now";
import { SnipeBanner } from "./sections/snipe-banner";
import { SubscribeForm } from "./subscribe-form";
import { SupplyBox } from "./supply-box";

function tally(allCells: Stock[]) {
    return {
        tracked: allCells.length,
        available: allCells.filter((s) => s === "available").length,
        limited: allCells.filter((s) => s === "limited").length,
        soldOut: allCells.filter((s) => s === "sold-out").length,
        notOffered: allCells.filter((s) => s === "not-offered").length,
        unknown: allCells.filter((s) => s === "unknown").length,
    };
}

export function RadarView({
    data,
    reviews = null,
}: {
    data: AvailabilityReadModel;
    reviews?: ReviewSummary | null;
}) {
    const allCells = data.families.flatMap((f) =>
        f.types.flatMap((t) => DCS.map((dc) => t.stock[dc])),
    );
    const totals = tally(allCells);

    return (
        <div className="flex w-full flex-1 flex-col">
            <Masthead observedAt={data.observedAt} />
            <div className="page-x mx-auto flex w-full max-w-[1440px] flex-1 flex-col pt-3 pb-6">
                <main id="main-content" className="flex w-full flex-col gap-3">
                    <RightNow
                        totals={totals}
                        noPoll={data.usingFallback}
                        observedAt={data.observedAt}
                    />
                    <div className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <MatrixControls
                            families={data.families.map((f) => ({
                                id: f.id,
                                label: f.label,
                            }))}
                            legend={<Legend />}
                        >
                            <AvailabilityMatrix
                                families={data.families}
                                tally={tallyByDc(data.families)}
                            />
                        </MatrixControls>
                        <aside className="flex flex-col gap-4 lg:pt-12">
                            <SnipeBanner />
                            <SupplyBox days={data.supplyHistory} />
                            <RecentDispatches
                                events={data.events.slice(0, 6)}
                            />
                            <ReviewsPanel summary={reviews} />
                        </aside>
                    </div>
                    <section
                        id="subscribe"
                        className="grid grid-cols-1 gap-x-12 gap-y-6 border-t border-hairline-strong pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
                    >
                        <div className="flex flex-col gap-3">
                            <h2 className="text-xl font-bold tracking-tight text-ink">
                                Subscribe to dispatches
                            </h2>
                            <p className="max-w-[48ch] text-base leading-[1.55] text-ink-soft">
                                One short email when a server type goes sold out
                                or returns to stock. Pick the events, families
                                and datacentres you care about.
                            </p>
                        </div>
                        <SubscribeForm />
                    </section>
                </main>
                <PageFooter pollCadence={data.pollCadence} />
            </div>
        </div>
    );
}
