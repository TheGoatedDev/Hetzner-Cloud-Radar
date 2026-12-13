import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { PageGrid, PageHead, RailPanel } from "@/app/_components/page-layout";
import { PostHogIdentify } from "@/app/_components/posthog-identify";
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
            <PostHogIdentify id={user.id} email={user.email} />
            <PageHead title="Hetzner connections">
                A connection is an API token for one Hetzner project. Radar
                encrypts it so only the snipe worker can read it, and never
                shows it again.
            </PageHead>
            <PageGrid
                narrow
                rail={
                    <>
                        <RailPanel title="Making a token">
                            <p>
                                Create a Read &amp; Write token in the Hetzner
                                Console (your project, Security, API tokens).
                                Use a project only for sniping: the token can
                                create and delete any server in it.
                            </p>
                        </RailPanel>
                        <RailPanel title="How Radar keeps it">
                            <p>
                                Sealed with a key only the snipe worker holds.
                                Deleted after 7 days with no active snipe.
                            </p>
                        </RailPanel>
                    </>
                }
            >
                <ConnectionList connections={connections} />
                <ConnectionForm
                    next={
                        typeof next === "string" && next.startsWith("/snipes")
                            ? safeNext(next)
                            : null
                    }
                />
            </PageGrid>
        </PageFrame>
    );
}
