export function SnipeBanner() {
    return (
        <aside
            aria-label="Hosted snipes"
            className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 border border-hairline-strong bg-paper-raised px-5 py-4"
        >
            <p className="flex-1 basis-80 text-sm text-ink">
                <span className="mr-2 font-mono text-xs uppercase tracking-[0.12em] text-accent">
                    New
                </span>
                Sold out where you need it? Radar can create your Hetzner server
                the moment that type comes back in stock. Pick a sold-out dot
                and choose “Snipe this”.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <a
                    href="/snipes"
                    className="inline-flex min-h-11 items-center rounded-edge bg-accent px-5 py-2 font-mono text-sm font-medium text-paper transition-colors hover:bg-accent-deep"
                >
                    Snipe it on Radar
                </a>
                <a
                    href="https://github.com/TheGoatedDev/hcloud-snipe"
                    className="inline-flex min-h-11 items-center font-mono text-xs text-ink-soft underline underline-offset-4 hover:text-accent"
                    rel="noopener noreferrer"
                    target="_blank"
                >
                    Or self-host <span translate="no">hcloud-snipe</span>
                </a>
            </div>
        </aside>
    );
}
