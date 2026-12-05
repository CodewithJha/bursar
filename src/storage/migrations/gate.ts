/** Memoises a migration run for the lifetime of the gate (one function invocation context); a failed run is forgotten so the next call retries. */
export function createMigrationGate(): (run: () => Promise<unknown>) => Promise<void> {
  let pending: Promise<void> | undefined;
  return (run) => {
    pending ??= run().then(
      () => undefined,
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  };
}
