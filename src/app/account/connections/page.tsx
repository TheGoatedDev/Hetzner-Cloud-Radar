import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { SectionHeader } from "@/app/_components/section-header";
import { safeNext } from "@/app/sign-in/safe-next";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { listConnections } from "@/lib/connections/connections";
import { ConnectionForm } from "./_components/connection-form";
import { ConnectionList } from "./_components/connection-list";

export const metadata: Metadata = {
    title: "Hetzner connections",
    robots: { index: false, follow: false },
};

export default async function ConnectionsPage({
    searchParams,
}: {
    searchParams: Promise<{ next?: string | string[] }>;
}) {
    const { user } = await requireSession("/account/connections");
    const { next } = await searchParams;
    const connections = await listConnections(user.id);
    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <section className="flex max-w-2xl flex-col gap-8 pt-10">
                <SectionHeader
                    as="h1"
                    kicker="Account"
                    title="Hetzner connections"
                    blurb="A connection is an API token for one Hetzner project. Radar encrypts it so only the snipe worker can read it, and never shows it again."
                />
                <ConnectionList connections={connections} />
                <ConnectionForm
                    next={
                        typeof next === "string" && next.startsWith("/snipes")
                            ? safeNext(next)
                            : null
                    }
                />
            </section>
        </PageFrame>
    );
}
