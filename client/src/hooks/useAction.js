import { useState } from 'react';

// Wraps an async action (such as saving a form) and tracks its state,
// so every form handles "pending" and "error" in the same way.
export function useAction(action) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);

  async function run(...args) {
    setIsPending(true);
    setError(null);
    try {
      await action(...args);
    } catch (caught) {
      setError(caught);
    } finally {
      setIsPending(false);
    }
  }

  return { run, isPending, error };
}
