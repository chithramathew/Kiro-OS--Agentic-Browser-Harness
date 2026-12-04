import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      // Resolve workspace packages from source so tests do not require a prior `pnpm build`
      // (the package `exports` point at dist/, which is gitignored).
      '@kiro-os/shared-contracts': fileURLToPath(new URL('./packages/shared-contracts/src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts', 'tests/**/*.test.ts'],
    exclude: ['tests/red-before-green/**'],
    reporters: ['default'],
  },
});
