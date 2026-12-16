import { unstable_noStore as noStore } from "next/cache";
import { getAvailabilityReadModel } from "@/lib/availability/read-model";
import { getReviewSummary } from "@/lib/feedback/summary";
import { RadarView } from "./_components/radar-view";

export const revalidate = 300;

export default async function Home() {
    const [data, reviews] = await Promise.all([
        getAvailabilityReadModel(),
        getReviewSummary(3),
    ]);

    if (data.usingFallback) {
        noStore();
    }

    return <RadarView data={data} reviews={reviews} />;
}
