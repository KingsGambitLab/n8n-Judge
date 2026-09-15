// Delete guest accounts and everything hanging off them.
//
//   DATABASE_URL="postgresql://…" node packages/db/clear-guests.mjs
//   … --dry-run          count what would go, delete nothing
//   … --older-than 30    only guests created more than 30 days ago
//   … --yes              skip the confirmation prompt (for scripts)
//
// /try mints one account per visitor, on purpose: a shared guest would drop two
// visitors into one attempt. The cost of that is rows, forever, so this is the
// counterpart — the housekeeping job for a portfolio link.
//
// Every relation to User and Session defaults to Restrict (the schema declares no
// `onDelete`), so a plain `user.delete()` fails while any trace still points at
// it. Deleting in the wrong order errors rather than corrupting anything, but
// getting the order right IS the job, which is why it lives here:
//
//   GradingReport ─┐
//   TraceEvent   ──┼─→ Session ─→ User
//   Rating       ──┘        Tour ─┘
//
// Reads DATABASE_URL from the environment ONLY, deliberately — same reasoning as
// seed-rubric.mjs and remove-problem.mjs. A script that deletes history must never
// pick up a connection string by accident.
import { PrismaClient } from '@prisma/client';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const assumeYes = args.includes('--yes');

const olderThanFlag = args.indexOf('--older-than');
const olderThanDays = olderThanFlag === -1 ? null : Number(args[olderThanFlag + 1]);
if (olderThanFlag !== -1 && (!Number.isFinite(olderThanDays) || olderThanDays < 0)) {
  console.error('--older-than wants a number of days, e.g. --older-than 30');
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error(
    'DATABASE_URL is not set. Pass it explicitly:\n  DATABASE_URL="postgresql://…" node packages/db/clear-guests.mjs'
  );
  process.exit(1);
}

const prisma = new PrismaClient();

const where = {
  isGuest: true,
  ...(olderThanDays == null
    ? {}
    : { createdAt: { lt: new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000) } }),
};

const guests = await prisma.user.findMany({ where, select: { id: true } });
const userIds = guests.map((u) => u.id);

if (!userIds.length) {
  console.log('No guest accounts to remove.');
  await prisma.$disconnect();
  process.exit(0);
}

const sessions = await prisma.session.findMany({
  where: { userId: { in: userIds } },
  select: { id: true },
});
const sessionIds = sessions.map((s) => s.id);

// Counted before anything goes, so the summary describes what WILL be deleted.
const counts = {
  guests: userIds.length,
  sessions: sessionIds.length,
  events: sessionIds.length ? await prisma.traceEvent.count({ where: { sessionId: { in: sessionIds } } }) : 0,
  reports: sessionIds.length ? await prisma.gradingReport.count({ where: { sessionId: { in: sessionIds } } }) : 0,
  ratings: sessionIds.length ? await prisma.rating.count({ where: { sessionId: { in: sessionIds } } }) : 0,
  tours: await prisma.tour.count({ where: { userId: { in: userIds } } }),
};

console.log(
  `\nAbout to permanently delete from ${new URL(process.env.DATABASE_URL.replace(/^postgres/, 'http')).host}:`
);
if (olderThanDays != null) console.log(`  guests created more than ${olderThanDays} day(s) ago`);
console.log('');
for (const [what, n] of Object.entries(counts)) console.log(`  ${String(n).padStart(6)}  ${what}`);
console.log('');

if (dryRun) {
  console.log('Dry run: nothing deleted.');
  await prisma.$disconnect();
  process.exit(0);
}

if (!assumeYes) {
  const { createInterface } = await import('node:readline/promises');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('Type the number of guests to confirm: ');
  rl.close();
  if (answer.trim() !== String(counts.guests)) {
    console.error('Did not match. Nothing deleted.');
    await prisma.$disconnect();
    process.exit(1);
  }
}

// One transaction: a half-cleared guest is a user row whose sessions are gone,
// which reads as a learner who never did anything rather than as a guest.
await prisma.$transaction(async (tx) => {
  if (sessionIds.length) {
    await tx.gradingReport.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await tx.traceEvent.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await tx.rating.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await tx.session.deleteMany({ where: { id: { in: sessionIds } } });
  }
  await tx.tour.deleteMany({ where: { userId: { in: userIds } } });
  await tx.user.deleteMany({ where: { id: { in: userIds } } });
});

console.log(`Removed ${counts.guests} guest account(s).`);
await prisma.$disconnect();
