import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Every test starts with an empty page, storage and set of fakes.
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
