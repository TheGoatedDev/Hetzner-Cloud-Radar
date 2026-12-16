import type { Metadata } from "next";
import { PostHogIdentify } from "@/app/_components/posthog-identify";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { listConnections } from "@/lib/connections/connections";
import { ACTIVE_STATUSES } from "@/lib/snipes/config";
import { listSnipes } from "@/lib/snipes/snipes";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead } from "../_components/page-layout";
import { AccountActions } from "./_components/account-actions";

export const metadata: Metadata = {
    title: "Account",
    robots: { index: false, follow: false },
};

const ghost =
    "inline-flex min-h-10 shrink-0 items-center border border-hairline-strong px-3 text-sm text-ink transition-colors hover:border-accent hover:text-accent";

export default async function AccountPage() {
    const { user } = await requireSession("/account");
    const [snipes, connections] = await Promise.all([
        listSnipes(user.id),
        listConnections(user.id),
    ]);
    const active = snipes.filter((s) =>
        (ACTIVE_STATUSES as readonly string[]).includes(s.status),
    ).length;
    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PostHogIdentify id={user.id} email={user.email} />
            <PageHead
                title="Your account"
                facts={[
                    { label: "Active snipes", value: active },
                    { label: "Connections", value: connections.length },
                ]}
            >
                <p>
                    Signed in as{" "}
                    <span className="font-bold text-ink" translate="no">
                        {user.email}
                    </span>
                    .
                </p>
            </PageHead>
            <PageGrid narrow>
                <ul className="flex flex-col border-t border-hairline-strong">
                    <li className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                        <div>
                            <p className="font-bold text-ink">Hosted snipes</p>
                            <p className="text-sm text-ink-soft">
                                Watch sold-out types and create servers when
                                they return.
                            </p>
                        </div>
                        <a href="/snipes" className={ghost}>
                            Open snipes
                        </a>
                    </li>
                    <li className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                        <div>
                            <p className="font-bold text-ink">
                                Hetzner connections
                            </p>
                            <p className="text-sm text-ink-soft">
                                API tokens for the projects Radar may create
                                servers in.
                            </p>
                        </div>
                        <a href="/account/connections" className={ghost}>
                            Manage connections
                        </a>
                    </li>
                    <li className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                        <div>
                            <p className="font-bold text-ink">
                                Email dispatches
                            </p>
                            <p className="text-sm text-ink-soft">
                                See and change the stock alerts sent to your
                                address.
                            </p>
                        </div>
                        <a href="/account/dispatches" className={ghost}>
                            Manage alerts
                        </a>
                    </li>
                    <li className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                        <div>
                            <p className="font-bold text-ink">Data archive</p>
                            <p className="text-sm text-ink-soft">
                                Download stock history older than 60 days as
                                CSV.
                            </p>
                        </div>
                        <a href="/archive" className={ghost}>
                            Open archive
                        </a>
                    </li>
                </ul>
                <AccountActions />
            </PageGrid>
        </PageFrame>
    );
}
