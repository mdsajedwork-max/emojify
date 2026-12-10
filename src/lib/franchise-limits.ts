// Cooldowns for franchise checks. Shared: the server enforces them (server/franchise-store.ts), the check button shows them.
export const CLAIM_MS = 3 * 60_000; // a refresh holds the franchise this long at most
export const MANUAL_MS = 24 * 3_600_000; // "Check for new titles" at most once a day, across all users
export const AUTO_MS = 30 * 24 * 3_600_000; // automatic checks at most monthly
export const SUMMARY_MAX = 300; // the description Gemini writes for a guide, shown on its page
