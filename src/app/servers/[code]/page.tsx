import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
    formatDuration,
    formatObservedAt,
} from "@/lib/availability/read-model";
import {
    getServerCodes,
    getServerDetail,
    type ServerDetail,
} from "@/lib/availability/server-detail";
import { DC_META, DCS, type DcCode, STOCK } from "@/lib/schema";
import { snipeHref } from "@/lib/snipes/form";
import { DispatchList } from "../../_components/dispatch-list";
import { PageFrame } from "../../_components/page-frame";
import {
    type Fact,
    PageGrid,
    PageHead,
    RailPanel,
    RailPlate,
} from "../../_components/page-layout";
import { SectionHeader } from "../../_components/section-header";
import { SnipeThisLink } from "../../_components/snipe-this-link";
import { StockGlyph } from "../../_components/stock-glyph";
import { AvailabilityCalendar } from "./_components/availability-calendar";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 1200;

export async function generateStaticParams() {
    return (await getServerCodes()).map((code) => ({
        code: code.toLowerCase(),
    }));
}

function specLine(detail: ServerDetail) {
    return `${detail.cores} vCPU · ${detail.memoryGb} GB RAM · ${detail.diskGb} GB disk`;
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ code: string }>;
}): Promise<Metadata> {
    const { code } = await params;
    const detail = await getServerDetail(code).catch(() => null);
    if (!detail) return { title: "Server not found" };

    const title = `${detail.code} availability`;
    const description = `${detail.code} (${detail.family.label} ${detail.family.kicker}, ${specLine(detail)}) stock per Hetzner Cloud datacentre, with 60 days of history.`;
    const url = `/servers/${detail.code.toLowerCase()}`;

    // Child openGraph/twitter replace the root ones (image included), so restate the shared fields.
    const images = [
        {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: "Hetzner Cloud Radar: live server-type availability by datacentre",
        },
    ];

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
            type: "website",
            locale: "en_GB",
            siteName: "Hetzner Cloud Radar",
            url,
            title,
            description,
            images,
        },
        twitter: { card: "summary", title, description, images },
    };
}

function titleCase(value: string | null) {
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "—";
}

function formatDay(iso: string | null) {
    return iso ? iso.slice(0, 10) : "—";
}

/** "12-13 18:40": month-day and UTC time, for the compact Last change row. */
function formatStamp(iso: string | null) {
    return iso ? `${iso.slice(5, 10)} ${iso.slice(11, 16)}` : "—";
}

function duration(ms: number) {
    return ms > 0 ? formatDuration(new Date(0), new Date(ms)) : "—";
}

function Specs({ detail }: { detail: ServerDetail }) {
    const rows: [string, ReactNode, boolean][] = [
        ["vCPU", detail.cores, true],
        ["Memory", `${detail.memoryGb} GB`, true],
        ["Disk", `${detail.diskGb} GB`, true],
        ["Architecture", detail.architecture, true],
        ["CPU", titleCase(detail.details.cpuType), false],
        ["Storage", titleCase(detail.details.storageType), false],
        [
            "Family",
            <>
                <span className="font-mono font-semibold">
                    {detail.family.label}
                </span>{" "}
                {detail.family.kicker}
            </>,
            false,
        ],
    ];
    return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            {rows.map(([label, value, mono]) => (
                <div key={label} className="contents">
                    <dt className="self-baseline text-xs text-ink-soft">
                        {label}
                    </dt>
                    <dd
                        className={`text-sm text-ink ${mono ? "font-mono font-semibold" : ""}`}
                    >
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function Plate({ dc, soldPct }: { dc: DcCode; soldPct: number | null }) {
    return (
        <div
            className="plate relative flex flex-col gap-1 border border-hairline-strong bg-plate px-2 pt-1.5 pb-1"
            title={`${DC_META[dc].city}, ${DC_META[dc].country}`}
        >
            <span className="text-center font-mono text-sm font-semibold tracking-[0.08em] text-ink">
                {dc}
            </span>
            <span aria-hidden className="block h-1 w-full bg-hairline-strong">
                <span
                    className="block h-1 bg-down"
                    style={{ width: `${soldPct ?? 0}%` }}
                />
            </span>
            <span className="text-center text-2xs leading-tight font-normal break-words text-ink-faint sm:text-xs">
                {DC_META[dc].city}
            </span>
            <span className="sr-only">
                , {DC_META[dc].country}.{" "}
                {soldPct === null
                    ? "No offered time in the last 60 days."
                    : `Sold out ${soldPct}% of the last 60 days.`}
            </span>
        </div>
    );
}

const CELL = "h-8 border-b border-hairline px-1 text-center";
const ROW_HEAD =
    "whitespace-nowrap border-b border-hairline pr-3 text-left text-xs font-normal text-ink-soft";
const GROUP = "border-t border-t-hairline-strong";

/** One table: datacentre plates as column heads; current state, price and 60-day stats as rows. */
function DcMatrix({ detail }: { detail: ServerDetail }) {
    const stats = new Map(detail.stats.map((row) => [row.dc, row]));
    const availablePct = (dc: DcCode) => stats.get(dc)?.availablePct ?? null;
    const anySoldOut = detail.dcs.some(
        (dc) => detail.current[dc].stock === "sold-out",
    );
    const rows: [string, (dc: DcCode) => ReactNode, boolean?][] = [
        ["€ / month", (dc) => detail.details.prices[dc]?.monthly ?? "—", true],
        ["€ / hour", (dc) => detail.details.prices[dc]?.hourly ?? "—"],
        [
            "Traffic",
            (dc) => {
                const tb = detail.details.prices[dc]?.includedTrafficTb;
                return tb ? `${tb} TB` : "—";
            },
        ],
        [
            "Available, 60 d",
            (dc) => {
                const pct = availablePct(dc);
                return pct === null ? "—" : `${pct}%`;
            },
            true,
        ],
        [
            "Sell-outs",
            (dc) => {
                const row = stats.get(dc);
                if (!row) return "—";
                return (
                    <>
                        {row.soldOutRuns}
                        {row.soldOutNow ? (
                            <span className="font-sans font-normal text-down">
                                {" "}
                                · now
                            </span>
                        ) : null}
                    </>
                );
            },
        ],
        ["Longest", (dc) => duration(stats.get(dc)?.longestSoldOutMs ?? 0)],
        ["Average", (dc) => duration(stats.get(dc)?.avgSoldOutMs ?? 0)],
        [
            "Last change",
            (dc) => (
                <span className="sm:whitespace-nowrap">
                    {formatStamp(stats.get(dc)?.lastChangeAt ?? null)}
                </span>
            ),
        ],
    ];

    return (
        <div className="flex flex-col gap-2">
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table
                    className="w-full table-fixed border-collapse text-sm tabular-nums"
                    style={{ minWidth: `${120 + detail.dcs.length * 84}px` }}
                >
                    <caption className="sr-only">
                        {detail.code} status, price and 60-day statistics per
                        datacentre
                    </caption>
                    <colgroup>
                        <col className="w-[120px] sm:w-[132px]" />
                    </colgroup>
                    <thead>
                        <tr>
                            <td />
                            {detail.dcs.map((dc) => {
                                const pct = availablePct(dc);
                                return (
                                    <th
                                        key={dc}
                                        scope="col"
                                        className="px-0.5 pb-2 align-bottom"
                                    >
                                        <Plate
                                            dc={dc}
                                            soldPct={
                                                pct === null ? null : 100 - pct
                                            }
                                        />
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th scope="row" className={ROW_HEAD}>
                                Status
                            </th>
                            {detail.dcs.map((dc) => {
                                const { stock } = detail.current[dc];
                                return (
                                    <td
                                        key={dc}
                                        className={`${CELL} text-xs font-medium ${
                                            stock === "sold-out"
                                                ? "border-b-down-edge bg-down-fill"
                                                : ""
                                        }`}
                                    >
                                        <span
                                            className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${STOCK[stock].textClass}`}
                                        >
                                            <StockGlyph
                                                stock={stock}
                                                className="glyph"
                                            />
                                            {STOCK[stock].label}
                                        </span>
                                    </td>
                                );
                            })}
                        </tr>
                        {anySoldOut ? (
                            <tr>
                                <td className="h-11 border-b border-hairline" />
                                {detail.dcs.map((dc) => (
                                    <td
                                        key={dc}
                                        className="h-11 border-b border-hairline px-1 text-center"
                                    >
                                        <SnipeThisLink
                                            type={detail.code}
                                            dc={dc}
                                            stock={detail.current[dc].stock}
                                            source="server_page"
                                            className="inline-flex min-h-8 items-center bg-accent px-3 text-xs font-bold whitespace-nowrap text-on-accent transition-colors hover:bg-accent-deep"
                                        />
                                    </td>
                                ))}
                            </tr>
                        ) : null}
                        {rows.map(([label, value, groupStart]) => (
                            <tr key={label}>
                                <th
                                    scope="row"
                                    className={`${ROW_HEAD} ${groupStart ? GROUP : ""}`}
                                >
                                    {label}
                                </th>
                                {detail.dcs.map((dc) => (
                                    <td
                                        key={dc}
                                        className={`${CELL} font-mono font-semibold text-ink ${groupStart ? GROUP : ""}`}
                                    >
                                        {value(dc)}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="text-xs text-ink-faint">
                Gauge on each plate: share of the last 60 days sold out while
                offered. Prices are gross list prices from the Hetzner Cloud
                API. Dates are UTC.
                {detail.dcs.length < DCS.length
                    ? ` Datacentres where ${detail.code} has not been offered in the last 60 days are hidden.`
                    : ""}
            </p>
        </div>
    );
}

function lowestMonthly(detail: ServerDetail) {
    const prices = detail.dcs
        .map((dc) =>
            Number.parseFloat(detail.details.prices[dc]?.monthly ?? ""),
        )
        .filter((n) => Number.isFinite(n));
    return prices.length ? `€${Math.min(...prices).toFixed(2)}` : null;
}

function meanAvailable(detail: ServerDetail) {
    const pcts = detail.stats
        .map((row) => row.availablePct)
        .filter((n): n is number => n !== null);
    return pcts.length
        ? `${Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length)}%`
        : null;
}

export default async function ServerPage({
    params,
}: {
    params: Promise<{ code: string }>;
}) {
    const { code } = await params;
    const detail = await getServerDetail(code);
    if (!detail) notFound();

    const { deprecation } = detail.details;
    const soldOutDcs = detail.dcs.filter(
        (dc) => detail.current[dc].stock === "sold-out",
    );
    const lowest = lowestMonthly(detail);
    const mean = meanAvailable(detail);
    const facts: Fact[] = [
        {
            label: "Sold out now",
            value: (
                <>
                    {soldOutDcs.length}
                    <span className="text-sm font-normal text-ink-soft">
                        {" "}
                        / {detail.dcs.length}
                    </span>
                </>
            ),
            tone: soldOutDcs.length > 0 ? "text-down" : "text-ink",
        },
        ...(lowest ? [{ label: "Lowest per month", value: lowest }] : []),
        ...(mean ? [{ label: "Available, 60 days", value: mean }] : []),
    ];

    const snipePlate =
        soldOutDcs.length > 0 ? (
            <RailPlate title={`Snipe ${detail.code}`}>
                <p>
                    Sold out in{" "}
                    {new Intl.ListFormat("en-GB").format(soldOutDcs)}. Radar
                    checks every 5 seconds and creates it in your Hetzner
                    project when one comes back.
                </p>
                <a
                    href={snipeHref(detail.code, soldOutDcs[0])}
                    className="inline-flex min-h-10 items-center self-start bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                >
                    Snipe it on Radar
                </a>
            </RailPlate>
        ) : null;

    return (
        <PageFrame
            observedAt={
                detail.latestPollAt
                    ? formatObservedAt(detail.latestPollAt)
                    : "awaiting first poll"
            }
        >
            <PageHead title={detail.code} code facts={facts}>
                <p>
                    {specLine(detail)}, in the{" "}
                    <span className="font-mono text-ink">
                        {detail.family.label}
                    </span>{" "}
                    {detail.family.kicker} family. Stock and price in every
                    datacentre that has offered it in the last 60 days.
                </p>
            </PageHead>
            <PageGrid
                rail={
                    <>
                        <div className="hidden lg:contents">{snipePlate}</div>
                        <RailPanel title="Specification">
                            <Specs detail={detail} />
                        </RailPanel>
                        <RailPanel title="Email dispatches">
                            <p>
                                Get a dispatch when {detail.family.label} types
                                sell out or restock in the datacentres you pick.
                            </p>
                            <a
                                href="/#subscribe"
                                className="mt-1 inline-flex min-h-8 items-center self-start border border-hairline-strong px-3 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
                            >
                                Choose alerts
                            </a>
                        </RailPanel>
                    </>
                }
            >
                {deprecation ? (
                    <p
                        role="note"
                        className="mb-8 border border-hairline-strong bg-paper-raised px-4 py-3 text-sm text-ink"
                    >
                        Hetzner has deprecated {detail.code}
                        {deprecation.announced
                            ? ` (announced ${formatDay(deprecation.announced)})`
                            : ""}
                        .
                        {deprecation.unavailableAfter
                            ? ` It can no longer be ordered after ${formatDay(deprecation.unavailableAfter)}.`
                            : ""}
                    </p>
                ) : null}
                <div className="flex flex-col gap-12">
                    <section className="flex flex-col gap-3">
                        <SectionHeader
                            title="Datacentres"
                            meta="Right now · last 60 days"
                        />
                        <DcMatrix detail={detail} />
                        {/* phones: the snipe call sits right under the table, not after the whole page */}
                        <div className="mt-4 lg:hidden">{snipePlate}</div>
                    </section>
                    <section className="flex flex-col gap-4">
                        <SectionHeader
                            title="Daily availability"
                            meta="UTC days"
                            blurb="One cell per UTC day in each datacentre, from every poll that day."
                        />
                        <AvailabilityCalendar rows={detail.calendar} />
                    </section>
                    <section className="flex flex-col gap-3">
                        <SectionHeader
                            title="Stock changes"
                            meta={`Last 60 days · ${detail.events.length}`}
                            blurb={`Sold-out, restock and rollout dispatches for ${detail.code}.`}
                        />
                        <DispatchList
                            events={detail.events}
                            emptyMessage={`No stock changes for ${detail.code} in the last 60 days.`}
                        />
                    </section>
                </div>
            </PageGrid>
        </PageFrame>
    );
}
