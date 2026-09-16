import type { Metadata } from 'next';
import '../src/index.css';

const TITLE = 'Judge — Learn n8n by building';
const DESCRIPTION =
  'An n8n simulator that teaches you to dissect a problem, build an AI-agent workflow, and stress-test it.';

// Where a relative metadata URL resolves from. A link preview is fetched by
// somebody else's server (WhatsApp, Slack, LinkedIn), so `og:image` has to be
// absolute or it is simply dropped — and only this deploy knows its own public
// name. AUTH_URL already carries it, because Auth.js needs the same fact for
// its redirects, and behind the Cloudflare worker that is the worker origin
// rather than the Railway one.
const SITE_URL = process.env.AUTH_URL?.trim() || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'n8n Judge',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
