/**
 * Creates a debounced version of a function with optional random jitter.
 * Used to prevent thundering herd when multiple clients react to the same broadcast.
 */
export function debouncedWithJitter(
  fn: () => void,
  delayMs: number,
  jitterMs: number = 0
): () => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    const jitter = jitterMs > 0 ? Math.random() * jitterMs : 0;
    timeoutId = setTimeout(() => {
      timeoutId = null;
      fn();
    }, delayMs + jitter);
  };
}
