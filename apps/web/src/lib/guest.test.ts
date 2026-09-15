import { describe, it, expect } from 'vitest';
import {
  GUEST_DISPLAY_EMAIL,
  GUEST_DISPLAY_NAME,
  GUEST_PROBLEM_SLUG,
  guestEnabled,
  guestEmail,
  isGuestEmail,
  publicIdentity,
  guestMayOpen,
} from './guest.ts';

describe('guestEnabled', () => {
  it('is off unless the deploy asked for it', () => {
    expect(guestEnabled({})).toBe(false);
    expect(guestEnabled({ FEATURE_GUEST: 'false' })).toBe(false);
    expect(guestEnabled({ FEATURE_GUEST: '1' })).toBe(false);
  });

  it('is on for exactly "true", trimmed and case-insensitive', () => {
    expect(guestEnabled({ FEATURE_GUEST: 'true' })).toBe(true);
    expect(guestEnabled({ FEATURE_GUEST: ' TRUE ' })).toBe(true);
  });
});

describe('guestEmail', () => {
  it('is unique per visitor, which is what keeps two interviewers out of one attempt', () => {
    expect(guestEmail('abc123')).toBe('guest-abc123@guest.judge.local');
    expect(guestEmail('abc123')).not.toBe(guestEmail('def456'));
  });

  it('is recognisable again afterwards, so cleanup can find them', () => {
    expect(isGuestEmail(guestEmail('abc123'))).toBe(true);
    expect(isGuestEmail('learner@scaler.com')).toBe(false);
    expect(isGuestEmail(null)).toBe(false);
  });
});

describe('publicIdentity', () => {
  it('shows a guest the name and address the product asks for, not the row in the database', () => {
    expect(publicIdentity({ email: 'guest-abc123@guest.judge.local', isGuest: true })).toEqual({
      email: GUEST_DISPLAY_EMAIL,
      name: GUEST_DISPLAY_NAME,
    });
  });

  it('leaves a real learner alone', () => {
    expect(publicIdentity({ email: 'learner@scaler.com', name: 'Asha Rao', isGuest: false })).toEqual({
      email: 'learner@scaler.com',
      name: 'Asha Rao',
    });
  });

  it('treats a missing flag as a real learner — a guest is only ever what the token says', () => {
    expect(publicIdentity({ email: 'learner@scaler.com' })).toEqual({
      email: 'learner@scaler.com',
      name: null,
    });
  });
});

describe('guestMayOpen', () => {
  it('lets a guest at the one case the link is for', () => {
    expect(guestMayOpen(GUEST_PROBLEM_SLUG, true)).toBe(true);
  });

  it('refuses a guest every other case, whoever asks and however', () => {
    expect(guestMayOpen('ops-request-desk', true)).toBe(false);
    expect(guestMayOpen('', true)).toBe(false);
  });

  it('does not constrain a signed-up learner', () => {
    expect(guestMayOpen('ops-request-desk', false)).toBe(true);
  });
});
