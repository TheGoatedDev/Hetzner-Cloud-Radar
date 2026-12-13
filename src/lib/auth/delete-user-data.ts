/**
 * Removes everything Radar holds for a user before Better Auth deletes the user row.
 * Explicit rather than relying on SQLite foreign-key cascades being switched on.
 */
export async function deleteUserData(_userId: string): Promise<void> {
    // Hetzner connections and Hosted snipes are added in later slices.
}
