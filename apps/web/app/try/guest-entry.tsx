'use client';

import { useEffect, useRef, useState } from 'react';
import { signIn } from 'next-auth/react';
import { GUEST_PROBLEM_SLUG } from '../../src/lib/guest';

// The whole of guest mode, as the visitor experiences it: land here, get an
// account, arrive in the case. Nothing to read, nothing to click.
//
// Client-side `signIn`, the same call the login form makes, rather than a server
// action — so this page is one hop with no cookie-writing edge cases, and a
// crawler that does not run JavaScript provisions nothing at all.

const DESTINATION = `/?problem=${GUEST_PROBLEM_SLUG}`;

const wrap: React.CSSProperties = {
  minHeight: '100vh',
  display: 'grid',
  placeItems: 'center',
  background: 'var(--surface-1, #F4F5F7)',
  padding: 24,
  textAlign: 'center',
};

const line: React.CSSProperties = {
  fontSize: 14,
  color: 'var(--fg-2, #565C69)',
};

export function GuestEntry() {
  const [failed, setFailed] = useState(false);
  // React mounts effects twice in development, and a double mount here would
  // mean two guest accounts for one visitor.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let cancelled = false;
    (async () => {
      try {
        // Already signed in — a guest coming back, or a real learner who opened
        // the link. Either way there is no reason to mint another account.
        const existing = await (await fetch('/api/auth/session')).json();
        if (existing?.user?.id) {
          window.location.replace(DESTINATION);
          return;
        }
        const res = await signIn('guest', { callbackUrl: DESTINATION, redirect: false });
        if (cancelled) return;
        // `signIn` resolves rather than throwing when the provider refuses, which
        // is what a deploy with guest mode switched off looks like from here.
        if (res?.error || !res?.url) {
          setFailed(true);
          return;
        }
        window.location.replace(res.url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div style={wrap}>
      {failed ? (
        <div style={line}>
          Could not start the guest run. <a href="/login">Sign in instead</a>.
        </div>
      ) : (
        <div style={line}>Setting up your run…</div>
      )}
    </div>
  );
}
