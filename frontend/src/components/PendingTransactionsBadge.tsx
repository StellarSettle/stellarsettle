import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { subscribeToPendingTransactions } from "../lib/pendingTransactions";

/**
 * Navigation badge showing how many submitted transactions are still awaiting
 * ledger confirmation (#358). Hidden while nothing is pending.
 */
export function PendingTransactionsBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => subscribeToPendingTransactions(setCount), []);

  if (count <= 0) return null;

  return (
    <span className="pending-badge" data-testid="pending-transactions-badge" title="Transactions awaiting ledger confirmation">
      <Clock size={13} aria-hidden="true" />
      {count}
    </span>
  );
}
