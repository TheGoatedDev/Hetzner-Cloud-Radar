import type { AvailabilityReadModel } from "@/lib/availability/read-model";
import { DCS, type Stock } from "@/lib/schema";
import { AvailabilityMatrix, tallyByDc } from "./availability-matrix";
import { MatrixControls } from "./matrix-controls";
import { RecentDispatches } from "./recent-dispatches";
import { SectionHeader } from "./section-header";
import { Legend } from "./sections/legend";
import { Masthead } from "./sections/masthead";
import { PageFooter } from "./sections/page-footer";
import { RightNow } from "./sections/right-now";
import { SnipeBanner } from "./sections/snipe-banner";
import { SupplyTrend } from "./sections/supply-trend";
import { SubscribeForm } from "./subscribe-form";

function tally(allCells: Stock[]) {
    return {
        tracked: allCells.length,
        available: allCells.filter((s) => s === "available").length,
        limited: allCells.filter((s) => s === "limited").length,
        soldOut: allCells.filter((s) => s === "sold-out").length,
        notOffered: allCells.filter((s) => s === "not-offered").length,
    };
}

export function RadarView({ data }: { data: AvailabilityReadModel }) {
    const allCells = data.families.flatMap((f) =>
        f.types.flatMap((t) => DCS.map((dc) => t.stock[dc])),
    );
    const totals = tally(allCells);

    return (
        <div className="flex w-full flex-1 flex-col">
            <Masthead observedAt={data.observedAt} />
            <div className="page-x mx-auto flex w-full max-w-[1440px] flex-1 flex-col pt-6 pb-6">
                <main id="main-content" className="flex w-full flex-col gap-6">
                    <RightNow
                        totals={totals}
                        topLine={data.topLine}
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
                        <aside className="flex flex-col gap-4 lg:pt-11">
                            <SnipeBanner />
                            <RecentDispatches
                                events={data.events.slice(0, 6)}
                            />
                        </aside>
                    </div>
                    <SupplyTrend days={data.supplyHistory} />
                    <section
                        id="subscribe"
                        className="flex max-w-3xl flex-col gap-6 pt-10"
                    >
                        <SectionHeader
                            kicker="Mailing list"
                            title="Subscribe to dispatches"
                            blurb="One short email when a server type goes sold out or returns to stock."
                        />
                        <SubscribeForm />
                    </section>
                </main>
                <PageFooter pollCadence={data.pollCadence} />
            </div>
        </div>
    );
}
