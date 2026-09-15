import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { prisma } from '@judge/db';
import { authConfig } from './auth.config';
import { guestEmail, guestEnabled } from './src/lib/guest';

// Email + password auth. Explicitly an interim measure — the plan is to
// federate to "Login with Scaler" SSO, which is why this uses Auth.js rather
// than a hand-rolled cookie: swapping in an OIDC provider later is a config
// change, not a rewrite.
//
// This is the Node-runtime half: it adds the Credentials provider (which needs
// Prisma) on top of the edge-safe `authConfig` that middleware uses.
//
// JWT sessions, not database sessions: the journey is a client-side SPA that
// checks the session on every screen, and a stateless token avoids a DB round
// trip per check. Role and batch ride in the token so guards don't query.

// A real bcrypt hash of a value no password can be, used to keep the
// wrong-email and wrong-password paths the same cost.
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.7Q6Zn3aP3KcU5r0m5ZzTQpLxQhV3Xy2';

// What a guest row stores instead of a password. Deliberately not a bcrypt hash
// of anything, so no input can ever match it — a guest account exists to be
// signed into by /try and by nothing else.
const GUEST_NO_PASSWORD = '!guest';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const email = String(raw?.email ?? '')
          .trim()
          .toLowerCase();
        const password = String(raw?.password ?? '');
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        // Always run a comparison, even with no user — otherwise a wrong email
        // returns measurably faster than a wrong password, which tells an
        // attacker which addresses are registered.
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !ok) return null;
        // Belt and braces: a guest holds no usable hash, so this is unreachable
        // — but a guest account must never be reachable by password, and that is
        // worth stating where someone changing this file will read it.
        if (user.isGuest) return null;

        return {
          id: user.id,
          email: user.email,
          role: user.role,
          batchId: user.batchId,
          isGuest: false,
        } as never;
      },
    }),

    // Guest mode: the portfolio link. `authorize` CREATES the account rather than
    // checking one, which is the whole trick — every guarded route wants a session
    // with a `User.id` and an owned `Session`, and a guest genuinely has both, so
    // grading, resume and the report work with no special cases anywhere else.
    //
    // One row per visitor, never a shared account: `POST /api/sessions` reuses the
    // attempt in progress for a (user, version) pair, so sharing one would drop two
    // visitors into a single attempt, each seeing the other's canvas and verdicts.
    //
    // Off unless the deploy asks for it, so the cohort service is unchanged.
    Credentials({
      id: 'guest',
      name: 'Guest',
      credentials: {},
      async authorize() {
        if (!guestEnabled()) return null;

        // The address carries the marker as well as the column, so cleanup can
        // find guests without a join. Random rather than derived from the row id,
        // which does not exist until the row does.
        const tag = randomUUID().replace(/-/g, '').slice(0, 12);
        const user = await prisma.user.create({
          data: {
            email: guestEmail(tag),
            passwordHash: GUEST_NO_PASSWORD,
            role: 'LEARNER',
            isGuest: true,
          },
          select: { id: true, email: true, role: true, batchId: true },
        });

        return { ...user, isGuest: true } as never;
      },
    }),
  ],
});
