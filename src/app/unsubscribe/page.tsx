import type { Metadata } from "next";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import type { DispatchPreferences } from "@/lib/marketing/preferences";
import { getMarketingContactPreferences } from "@/lib/marketing/resend";
import { verifyEmailToken } from "@/lib/marketing/unsubscribe-token";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead } from "../_components/page-layout";
import { UnsubscribeForm } from "./_components/unsubscribe-form";

export const metadata: Metadata = {
    title: "Unsubscribe",
    description: "Unsubscribe from Hetzner Cloud Radar dispatches.",
    robots: { index: false, follow: false },
};

type Search = { email?: string; token?: string };

export default async function UnsubscribePage({
    searchParams,
}: {
    searchParams: Promise<Search>;
}) {
    const { email, token } = await searchParams;
    const lower = email?.toLowerCase() ?? "";
    const tokenValid =
        !!lower && !!token && (await verifyEmailToken(lower, token));
    let initialPreferences: DispatchPreferences | null = null;
    let preferenceLoadError: string | null = null;

    if (tokenValid) {
        try {
            initialPreferences = await getMarketingContactPreferences({
                email: lower,
            });
        } catch (error) {
            preferenceLoadError =
                error instanceof Error
                    ? error.message
                    : "Could not load current preferences.";
        }
    }

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead title="Unsubscribe">
                Remove your address from Hetzner Cloud Radar dispatches, or keep
                just one type of alert. The change applies immediately.
            </PageHead>
            {tokenValid && token ? (
                <UnsubscribeForm
                    email={lower}
                    prefilledToken={token}
                    initialPreferences={initialPreferences}
                    preferenceLoadError={preferenceLoadError}
                />
            ) : (
                <PageGrid narrow>
                    <div className="flex max-w-[60ch] flex-col gap-4 font-sans text-base leading-[1.55] text-ink-soft">
                        <p>
                            This page needs the unsubscribe link from a recent
                            dispatch. Or sign in with the address you subscribed
                            with to change or stop your alerts.
                        </p>
                        <a
                            href="/sign-in?next=%2Faccount%2Fdispatches"
                            className="inline-flex min-h-11 w-fit items-center bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                        >
                            Sign in to manage alerts
                        </a>
                    </div>
                </PageGrid>
            )}
        </PageFrame>
    );
}
