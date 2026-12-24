import { defineConfig } from 'vitest/config';
// Unit tests need nothing. `npm run e2e` needs the local stack running.
export default defineConfig({ test: { projects: [{ test: { name: 'unit', include: ['test/**/*.test.ts'] } }, { test: { name: 'e2e', include: ['e2e/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000, fileParallelism: false } }] } });
