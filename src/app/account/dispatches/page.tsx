import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { PageGrid, PageHead } from "@/app/_components/page-layout";
import { PostHogIdentify } from "@/app/_components/posthog-identify";
import { UnsubscribeForm } from "@/app/unsubscribe/_components/unsubscribe-form";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import type { DispatchPreferences } from "@/lib/marketing/preferences";
import { getMarketingContactPreferences } from "@/lib/marketing/resend";

export const metadata: Metadata = {
    title: "Email dispatches",
    robots: { index: false, follow: false },
};

const EVENT_LABEL = { soldout: "Sold out", restock: "Restock" } as const;

export default async function DispatchesPage() {
    const { user } = await requireSession("/account/dispatches");
    const email = user.email.toLowerCase();
    let preferences: DispatchPreferences | null = null;
    let loadError: string | null = null;
    try {
        preferences = await getMarketingContactPreferences({ email });
    } catch (error) {
        loadError =
            error instanceof Error
                ? error.message
                : "Could not load current preferences.";
    }
    const subscribed = preferences !== null && preferences.events.length > 0;

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PostHogIdentify id={user.id} email={user.email} />
            <PageHead title="Email dispatches">
                {subscribed && preferences ? (
                    <p>
                        <span className="font-bold text-ink" translate="no">
                            {email}
                        </span>{" "}
                        gets{" "}
                        {preferences.events
                            .map((e) => EVENT_LABEL[e])
                            .join(" and ")}{" "}
                        alerts for{" "}
                        {preferences.families
                            .map((f) => f.toUpperCase())
                            .join(", ")}{" "}
                        in {preferences.datacentres.join(", ")}.
                    </p>
                ) : loadError ? (
                    <p>Current preferences could not load.</p>
                ) : (
                    <p>
                        <span className="font-bold text-ink" translate="no">
                            {email}
                        </span>{" "}
                        is not subscribed to any dispatches.
                    </p>
                )}
            </PageHead>
            {subscribed || loadError ? (
                <UnsubscribeForm
                    prefilledEmail={email}
                    prefilledToken=""
                    emailLocked
                    fromAccount
                    initialPreferences={preferences}
                    preferenceLoadError={loadError}
                />
            ) : (
                <PageGrid narrow>
                    <a
                        href="/#subscribe"
                        className="inline-flex min-h-11 w-fit items-center bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                    >
                        Subscribe on the homepage
                    </a>
                </PageGrid>
            )}
        </PageFrame>
    );
}
