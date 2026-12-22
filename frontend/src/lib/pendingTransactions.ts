/**
 * Reactive store for transactions awaiting ledger confirmation (#358).
 *
 * Write flows register a transaction before signing/submission and release it
 * once the refreshed read confirms the ledger included it. The nav badge
 * subscribes, so it updates reactively as counts change.
 */

type Listener = (count: number) => void;

let count = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(count);
}

export function subscribeToPendingTransactions(listener: Listener): () => void {
  listeners.add(listener);
  listener(count);
  return () => {
    listeners.delete(listener);
  };
}

export function pendingTransactionCount(): number {
  return count;
}

/** Marks a transaction as pending; returns a release handle. */
export function beginPendingTransaction(): () => void {
  count += 1;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    count = Math.max(0, count - 1);
    emit();
  };
}
