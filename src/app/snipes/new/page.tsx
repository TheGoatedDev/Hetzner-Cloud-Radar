import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { PageGrid, PageHead } from "@/app/_components/page-layout";
import { PostHogIdentify } from "@/app/_components/posthog-identify";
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
            <PostHogIdentify id={user.id} email={user.email} />
            <PageHead title="New snipe">
                Radar checks Hetzner every 5 seconds and creates your servers
                the moment one of your type and datacentre pairs can be ordered.
            </PageHead>
            {usable.length === 0 ? (
                <PageGrid narrow>
                    <p className="text-base text-ink">
                        Add a Hetzner connection first.{" "}
                        <a
                            href={`/account/connections?next=${encodeURIComponent(here)}`}
                            className="underline underline-offset-4 hover:text-accent"
                        >
                            Add a connection
                        </a>
                    </p>
                </PageGrid>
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
        </PageFrame>
    );
}
