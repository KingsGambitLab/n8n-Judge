import type { Metadata } from 'next';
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

// The card people see when this link is pasted somewhere. The picture itself is
// `opengraph-image.png` in this folder: Next serves it and writes the og:image
// tags (url, type, and the real 1200x630 dimensions) from the file, so there is
// nothing here to keep in sync with it. `opengraph-image.alt.txt` is its alt.
//
// Twitter is told `summary_large_image` in the root layout, and reads og:image
// when there is no twitter:image — so one file covers WhatsApp, Slack,
// LinkedIn and X alike.
const TITLE = 'Try n8n Judge, no signup';
const DESCRIPTION =
  'Build an AI email-triage workflow in a real n8n-style canvas, and get graded on it. One click, no account.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
  // `card` is repeated from the root layout on purpose: a page-level `twitter`
  // block REPLACES the root one rather than merging into it, and without it the
  // card falls back to `summary`, which is the small square thumbnail.
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export default function TryPage() {
  if (!guestEnabled()) notFound();
  return <GuestEntry />;
}
