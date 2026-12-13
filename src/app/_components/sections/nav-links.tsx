"use client";

import { usePathname } from "next/navigation";

const LINKS = [
    { href: "/", label: "Availability" },
    { href: "/dispatches", label: "Dispatches" },
    { href: "/snipes", label: "Snipes" },
    { href: "/methodology", label: "Methodology" },
];

function isCurrent(pathname: string, href: string) {
    if (href === "/")
        return pathname === "/" || pathname.startsWith("/servers");
    return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks() {
    const pathname = usePathname() ?? "/";
    return (
        <nav
            aria-label="Primary"
            className="-mb-px flex min-w-0 gap-6 self-stretch overflow-x-auto"
        >
            {LINKS.map((l) => {
                const current = isCurrent(pathname, l.href);
                return (
                    <a
                        key={l.href}
                        href={l.href}
                        aria-current={current ? "page" : undefined}
                        className={`flex shrink-0 items-center border-b-2 text-sm transition-colors ${
                            current
                                ? "border-accent font-semibold text-ink"
                                : "border-transparent text-ink-soft hover:text-ink"
                        }`}
                    >
                        {l.label}
                    </a>
                );
            })}
        </nav>
    );
}
