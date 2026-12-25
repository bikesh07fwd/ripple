import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    // The browser only talks to Vite, which passes /api calls to Express.
    // Everything has one origin, so the server needs no CORS setup.
    proxy: { '/api': 'http://localhost:4000' },
  },
  test: {
    environment: 'jsdom', // a simulated browser, so components can render in tests
    setupFiles: './tests/setup.js',
  },
});
