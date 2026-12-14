import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { PageGrid, PageHead } from "@/app/_components/page-layout";
import { ARCHIVE_TABLES, type ArchiveTable } from "@/lib/archive/archive";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { getDb } from "@/lib/db/client";
import { dataArchives } from "@/lib/db/schema";

export const metadata: Metadata = {
    title: "Data archive",
    robots: { index: false, follow: false },
};

const TABLES = Object.keys(ARCHIVE_TABLES) as ArchiveTable[];

const size = (bytes: number) =>
    bytes < 1024 ? `${bytes} B` : `${Math.ceil(bytes / 1024)} KB`;

export default async function ArchivePage() {
    await requireSession("/archive");
    const rows = await (await getDb())
        .select()
        .from(dataArchives)
        .orderBy(desc(dataArchives.dateUtc));
    const days = Map.groupBy(rows, (r) => r.dateUtc);

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead
                title="Data archive"
                facts={[{ label: "Archived days", value: days.size }]}
            >
                Radar keeps 60 days of stock history (one day of poll runs) in
                its database. Older rows move here as one gzipped CSV per table
                per UTC day.
            </PageHead>
            <PageGrid narrow>
                {days.size === 0 ? (
                    <p className="text-ink-soft">
                        Nothing archived yet. The first files appear once data
                        passes its warm window.
                    </p>
                ) : (
                    <ul className="flex flex-col border-t border-hairline-strong">
                        {[...days].map(([day, files]) => (
                            <li
                                key={day}
                                className="flex flex-col gap-2 border-b border-hairline py-3 sm:flex-row sm:items-baseline sm:gap-6"
                            >
                                <span className="w-28 shrink-0 font-mono text-ink">
                                    {day}
                                </span>
                                <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                    {TABLES.flatMap((table) => {
                                        const file = files.find(
                                            (f) => f.tableName === table,
                                        );
                                        return file
                                            ? [
                                                  <a
                                                      key={table}
                                                      href={`/api/archive/${table}/${day}`}
                                                      className="text-ink underline decoration-hairline-strong underline-offset-4 hover:text-accent"
                                                  >
                                                      <span translate="no">
                                                          {table}
                                                      </span>{" "}
                                                      <span className="font-mono text-ink-soft">
                                                          {file.rowCount} rows,{" "}
                                                          {size(file.bytes)}
                                                      </span>
                                                  </a>,
                                              ]
                                            : [];
                                    })}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </PageGrid>
        </PageFrame>
    );
}
