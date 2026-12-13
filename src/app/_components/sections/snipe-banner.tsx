export function SnipeBanner() {
    return (
        <aside
            aria-label="Hosted snipes"
            className="plate relative flex flex-col gap-3 border border-hairline-strong bg-plate px-4 py-4"
        >
            <p className="text-sm text-ink">
                Sold out where you need it? Radar can create your Hetzner server
                the moment that type is back in stock. Select a sold-out cell
                and choose “Snipe this”.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <a
                    href="/snipes"
                    className="inline-flex min-h-10 items-center bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                >
                    Snipe it on Radar
                </a>
                <a
                    href="https://github.com/TheGoatedDev/hcloud-snipe"
                    className="inline-flex min-h-10 items-center text-xs text-ink-soft underline underline-offset-4 hover:text-accent"
                    rel="noopener noreferrer"
                    target="_blank"
                >
                    Or self-host&nbsp;<span translate="no">hcloud-snipe</span>
                </a>
            </div>
        </aside>
    );
}
