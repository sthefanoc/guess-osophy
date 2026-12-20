export const APP_NAME = "Phil's Guess-osophy";

/**
 * Resolves the public app URL used in shareable reports.
 * Prefers the `VITE_APP_URL` build variable (set it once a custom domain exists),
 * otherwise falls back to the current origin so shares always link back to
 * wherever the game is hosted.
 */
export function getAppUrl(
  configured: string | undefined = import.meta.env.VITE_APP_URL,
  origin: string | undefined = typeof window !== 'undefined'
    ? window.location.origin
    : undefined,
): string {
  const candidate = configured?.trim() || origin || '';
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return `${parsed.origin}/`;
  } catch {
    return '';
  }
}
