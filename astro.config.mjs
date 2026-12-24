import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';

// The page our own scene pictures are taken on. Never in a normal build.
const lab = { name: 'lab', hooks: { 'astro:config:setup': ({ injectRoute }) => { if (process.env.LAB) injectRoute({ pattern: '/lab', entrypoint: './src/lab/index.astro' }); } } };

// Vercel in production, a plain Node server everywhere else
// (your laptop, CI end-to-end tests).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://pearloom.com',
  output: 'static',
  adapter: process.env.VERCEL ? vercel({ maxDuration: 60 }) : node({ mode: 'standalone' }),
  integrations: [preact(), lab],
  trailingSlash: 'ignore',
  // src/middleware.ts checks the origin itself, so that the Stripe and
  // Resend webhooks can get through while everything else is refused.
  security: { checkOrigin: false },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Addresses from the first Pearloom that are out in inboxes and bookmarks.
  redirects: {
    '/wizard': '/make', '/wizard/new': '/make', '/start': '/make',
    '/templates': '/looks', '/store': '/pricing', '/upgrade': '/pricing', '/forgot': '/login', '/co-host/[token]': '/join/[token]', '/std/[slug]': '/sites/[slug]', '/a/[slug]': '/sites/[slug]',
  },
  devToolbar: { enabled: false },
});
