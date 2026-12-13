import type { PropsWithChildren } from "react";
import { POLL_CADENCE } from "@/lib/availability/read-model";
import { Masthead } from "./sections/masthead";
import { PageFooter } from "./sections/page-footer";

export function PageFrame({
    children,
    observedAt,
}: PropsWithChildren<{
    observedAt: string;
}>) {
    // outer w-full: body is flex-col; mx-auto alone shrinks shell to content width
    return (
        <div className="flex w-full flex-1 flex-col">
            <Masthead observedAt={observedAt} />
            <div className="page-x mx-auto flex w-full max-w-[1440px] flex-1 flex-col pb-6">
                <main id="main-content" className="w-full">
                    {children}
                </main>
                <PageFooter pollCadence={POLL_CADENCE} />
            </div>
        </div>
    );
}
