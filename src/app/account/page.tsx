import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { PageFrame } from "../_components/page-frame";
import { SectionHeader } from "../_components/section-header";
import { AccountActions } from "./_components/account-actions";

export const metadata: Metadata = {
    title: "Account",
    robots: { index: false, follow: false },
};

export default async function AccountPage() {
    const { user } = await requireSession("/account");
    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <section className="flex max-w-xl flex-col gap-6 pt-10">
                <SectionHeader as="h1" kicker="Account" title="Your account" />
                <p className="font-sans text-base text-ink">
                    Signed in as{" "}
                    <span className="font-mono" translate="no">
                        {user.email}
                    </span>
                    .
                </p>
                <p className="font-sans text-base">
                    <a
                        href="/snipes"
                        className="text-ink underline underline-offset-4 hover:text-accent"
                    >
                        Hosted snipes
                    </a>
                    {" · "}
                    <a
                        href="/account/connections"
                        className="text-ink underline underline-offset-4 hover:text-accent"
                    >
                        Hetzner connections
                    </a>
                </p>
                <AccountActions />
            </section>
        </PageFrame>
    );
}
