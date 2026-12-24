import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';

// Vercel in production, a plain Node server everywhere else
// (your laptop, CI end-to-end tests).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://pearloom.com',
  output: 'static',
  adapter: process.env.VERCEL ? vercel({ maxDuration: 60 }) : node({ mode: 'standalone' }),
  integrations: [preact()],
  trailingSlash: 'ignore',
  // src/middleware.ts checks the origin itself, so that the Stripe and
  // Resend webhooks can get through while everything else is refused.
  security: { checkOrigin: false },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
