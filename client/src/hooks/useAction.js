import { useRef, useState } from 'react';

// Wraps an async action (such as saving a form) and tracks its state,
// so every form handles "pending" and "error" in the same way.
export function useAction(action) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const latestRun = useRef(0);

  async function run(...args) {
    latestRun.current += 1;
    const thisRun = latestRun.current;
    setIsPending(true);
    setError(null);

    let caught = null;
    try {
      await action(...args);
    } catch (thrown) {
      caught = thrown;
    }

    // If the user started it again, only the newest run may change the page.
    if (thisRun !== latestRun.current) return;
    setError(caught);
    setIsPending(false);
  }

  return { run, isPending, error };
}
