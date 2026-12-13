import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead, RailPanel } from "../_components/page-layout";
import { SignInForm } from "./_components/sign-in-form";
import { safeNext } from "./safe-next";

export const metadata: Metadata = {
    title: "Sign in",
    description: "Sign in to Hetzner Cloud Radar to run Hosted snipes.",
    robots: { index: false, follow: false },
};

export default async function SignInPage({
    searchParams,
}: {
    searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
    const { next, error } = await searchParams;
    const returnTo = safeNext(next);
    if (await getSession()) redirect(returnTo);

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead title="Sign in">
                We email you a link that signs you in. No password. New
                addresses get an account on first sign-in.
            </PageHead>
            <PageGrid
                narrow
                rail={
                    <RailPanel title="What an account is for">
                        <p>
                            Reading the radar never needs one. Sign in to run
                            Hosted snipes and to store Hetzner connections.
                        </p>
                    </RailPanel>
                }
            >
                <div className="max-w-[480px]">
                    <SignInForm
                        returnTo={returnTo}
                        linkError={
                            error
                                ? "That sign-in link has expired or was already used. Request a new one."
                                : null
                        }
                    />
                </div>
            </PageGrid>
        </PageFrame>
    );
}
