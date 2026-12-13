/** Only same-site paths, so the sign-in link cannot redirect anywhere else. */
export function safeNext(next: string | undefined): string {
    if (
        !next ||
        !next.startsWith("/") ||
        next.startsWith("//") ||
        next.includes("\\")
    )
        return "/snipes";
    return next;
}
