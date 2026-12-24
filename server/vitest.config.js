import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // A fake secret, used only by tests.
    env: { JWT_SECRET: 'test-secret-not-used-anywhere-else' },
    // Starting the in-memory MongoDB can take a few seconds.
    hookTimeout: 60_000,
  },
});
