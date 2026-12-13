import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { SectionHeader } from "@/app/_components/section-header";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { listConnections } from "@/lib/connections/connections";
import { MAX_COUNT } from "@/lib/snipes/config";
import { getHourlyPrices } from "@/lib/snipes/prices";
import { SnipeForm } from "./_components/snipe-form";

export const metadata: Metadata = {
    title: "New Hosted snipe",
    robots: { index: false, follow: false },
};

export default async function NewSnipePage({
    searchParams,
}: {
    searchParams: Promise<{ target?: string }>;
}) {
    const { target } = await searchParams;
    const here = `/snipes/new${target ? `?target=${encodeURIComponent(target)}` : ""}`;
    const { user } = await requireSession(here);
    const [connections, prices] = await Promise.all([
        listConnections(user.id),
        getHourlyPrices(),
    ]);
    const usable = connections.filter((c) => !c.purgedAt);
    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <section className="flex max-w-2xl flex-col gap-8 pt-10">
                <SectionHeader
                    as="h1"
                    kicker="Hosted snipe"
                    title="New snipe"
                    blurb="Radar checks Hetzner every 5 seconds and creates your servers the moment one of your type and datacentre pairs can be ordered."
                />
                {usable.length === 0 ? (
                    <p className="font-sans text-base text-ink">
                        Add a Hetzner connection first.{" "}
                        <a
                            href={`/account/connections?next=${encodeURIComponent(here)}`}
                            className="underline underline-offset-4 hover:text-accent"
                        >
                            Add a connection
                        </a>
                    </p>
                ) : (
                    <SnipeForm
                        connections={usable.map((c) => ({
                            id: c.id,
                            name: c.name,
                        }))}
                        prices={prices}
                        initialTarget={target ?? ""}
                        maxCount={MAX_COUNT}
                    />
                )}
            </section>
        </PageFrame>
    );
}
