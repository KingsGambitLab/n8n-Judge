// Guest mode — the shareable link that lets someone walk one case without an account.
//
// A guest is a REAL user row with a real NextAuth session, because that is what
// every guarded surface checks: `auth()` for a `User.id`, then `Session.userId`
// against it. Anything lighter (a shared account, or no row at all) breaks the
// thing the link exists to show — server-authoritative grading, resume, and the
// report, which replays the session's own TraceEvents.
//
// One row PER VISITOR, not one shared guest: `POST /api/sessions` reuses the
// attempt in progress for a (user, version) pair, so a shared account would put
// two visitors inside one attempt, each seeing the other's canvas and verdicts.
//
// This module is the pure half — imported by the edge-safe auth config, by the
// Node-runtime provider, and by the API routes, so all three agree on who a
// guest is and what a guest may open.

/** The one case a guest may open. The link is for this and nothing else. */
export const GUEST_PROBLEM_SLUG = 'email-triage';

/** Guest rows are marked in the address as well as the column, so cleanup can find them without a join. */
export const GUEST_EMAIL_DOMAIN = 'guest.judge.local';

// What a guest is SHOWN. The stored address has to be unique per visitor; the
// address on screen does not, and a recruiter should see something that reads
// like an account rather than a row id. Nothing authenticates or authorises on
// these two values — routes use `user.id`, the admin gate uses `role`.
export const GUEST_DISPLAY_EMAIL = 'guest@gmail.com';
export const GUEST_DISPLAY_NAME = 'Guest';

/**
 * Is guest mode open on this deploy?
 *
 * Off unless asked for, so the cohort deployment is unchanged by any of this and
 * only the portfolio one carries an unauthenticated way in.
 */
export function guestEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.FEATURE_GUEST?.trim().toLowerCase() === 'true';
}

/** The stored address for one guest. Unique, because `User.email` is. */
export function guestEmail(id: string): string {
  return `guest-${id}@${GUEST_EMAIL_DOMAIN}`;
}

export function isGuestEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.endsWith(`@${GUEST_EMAIL_DOMAIN}`);
}

/**
 * The identity a browser is allowed to see, from the claims on the token.
 *
 * Guests are rewritten here rather than at the point of display, so the avatar,
 * the account menu and the report's greeting cannot disagree about it — none of
 * them had to change to get "Guest / guest@gmail.com".
 */
export function publicIdentity(claims: {
  email?: string | null;
  name?: string | null;
  isGuest?: boolean | null;
}): { email: string; name: string | null } {
  if (claims.isGuest) return { email: GUEST_DISPLAY_EMAIL, name: GUEST_DISPLAY_NAME };
  return { email: claims.email ?? '', name: claims.name ?? null };
}

/**
 * May this caller open this case?
 *
 * Asked on the server for the catalogue, the single problem and session
 * creation, so a hand-written fetch cannot reach past the one case either. A
 * signed-up learner is never constrained by it.
 */
export function guestMayOpen(slug: string, isGuest: boolean | null | undefined): boolean {
  if (!isGuest) return true;
  return slug === GUEST_PROBLEM_SLUG;
}
