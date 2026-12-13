export const hcloudApiBase = () =>
    process.env.HCLOUD_API_BASE ?? "https://api.hetzner.cloud/v1";

/** Null when the token can read the project; otherwise a reason to show the user. */
export async function checkHetznerToken(token: string): Promise<string | null> {
    let res: Response;
    try {
        res = await fetch(`${hcloudApiBase()}/server_types?per_page=1`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        return "Could not reach the Hetzner API. Try again.";
    }
    if (res.ok) return null;
    if (res.status === 401)
        return "Hetzner rejected this token. Check you copied all of it.";
    if (res.status === 403) return "This token has no access to the project.";
    return `Hetzner answered HTTP ${res.status}. Try again.`;
}
