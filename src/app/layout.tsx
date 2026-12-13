import type { Metadata, Viewport } from "next";
import { Chivo, Chivo_Mono } from "next/font/google";
import { CookieBanner } from "@/app/_components/cookie-banner";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const chivo = Chivo({
    subsets: ["latin"],
    variable: "--font-chivo",
    display: "swap",
});
const chivoMono = Chivo_Mono({
    subsets: ["latin"],
    variable: "--font-chivo-mono",
    display: "swap",
});

export const viewport: Viewport = {
    themeColor: "oklch(0.15 0.004 250)",
    colorScheme: "dark",
};

const title = "Hetzner Cloud availability · live stock by datacentre";
const description =
    "Independent Hetzner Cloud server availability tracker. Live stock by datacentre for CX, CAX, CPX, and CCX, with stock-out history and email dispatches.";

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        default: title,
        template: "%s · Hetzner Cloud Radar",
    },
    description,
    alternates: {
        canonical: "/",
        types: {
            "application/atom+xml": "/feed.atom",
        },
    },
    openGraph: {
        type: "website",
        locale: "en_GB",
        url: "/",
        siteName: "Hetzner Cloud Radar",
        title,
        description,
    },
    twitter: {
        card: "summary",
        title,
        description,
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            className={`h-full antialiased ${chivo.variable} ${chivoMono.variable}`}
        >
            <body className="bg-paper text-ink min-h-full flex flex-col">
                <a href="#main-content" className="skip-link">
                    Skip to content
                </a>
                {children}
                <CookieBanner />
            </body>
        </html>
    );
}
