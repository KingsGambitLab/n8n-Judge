import { notFound } from 'next/navigation';
import { guestEnabled } from '../../src/lib/guest';
import { GuestEntry } from './guest-entry';

// `/try` — the link to hand someone who should not have to sign up.
//
// Not in the middleware matcher, so it is reachable signed out. 404 rather than
// a message when the deploy has not asked for guest mode: a cohort deployment
// should not advertise a way in that it does not have.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default function TryPage() {
  if (!guestEnabled()) notFound();
  return <GuestEntry />;
}
