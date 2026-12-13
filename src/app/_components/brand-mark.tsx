// Afterglow mark (public/brand/mark.svg) inlined so it follows the dark theme instead of the OS scheme.
export function BrandMark({ className }: { className?: string }) {
    return (
        // biome-ignore lint/a11y/noSvgWithoutTitle: decorative; the wordmark beside it names the site
        <svg viewBox="-30 -30 60 60" aria-hidden className={className}>
            <circle
                cx="-12"
                cy="-24"
                r="3.75"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <circle
                cx="0"
                cy="-24"
                r="3.75"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path d="M0 -28.5A4.5 4.5 0 0 1 0 -19.5Z" fill="currentColor" />
            <circle cx="12" cy="-24" r="4.5" fill="currentColor" />
            <circle cx="-24" cy="-12" r="1.6" fill="currentColor" />
            <circle cx="-12" cy="-12" r="1.6" fill="currentColor" />
            <circle
                cx="0"
                cy="-12"
                r="3.75"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path d="M0 -16.5A4.5 4.5 0 0 1 0 -7.5Z" fill="currentColor" />
            <rect x="8" y="-16" width="8" height="8" fill="var(--accent)" />
            <circle cx="24" cy="-12" r="1.6" fill="currentColor" />
            <circle cx="-24" cy="0" r="1.6" fill="currentColor" />
            <circle cx="-12" cy="0" r="1.6" fill="currentColor" />
            <circle cx="0" cy="0" r="4.5" fill="currentColor" />
            <circle cx="12" cy="0" r="1.6" fill="currentColor" />
            <circle cx="24" cy="0" r="1.6" fill="currentColor" />
            <circle cx="-24" cy="12" r="1.6" fill="currentColor" />
            <circle cx="-12" cy="12" r="1.6" fill="currentColor" />
            <circle cx="0" cy="12" r="1.6" fill="currentColor" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
            <circle cx="24" cy="12" r="1.6" fill="currentColor" />
            <circle cx="-12" cy="24" r="1.6" fill="currentColor" />
            <circle cx="0" cy="24" r="1.6" fill="currentColor" />
            <circle cx="12" cy="24" r="1.6" fill="currentColor" />
        </svg>
    );
}
