const LEDGERS_PER_DAY = 17_280;

/** #400: projects remaining expiry ledgers into whole days (rounded up). */
export function expiryDaysRemaining(expiresInLedgers: number): number {
  return Math.ceil(Math.max(expiresInLedgers, 0) / LEDGERS_PER_DAY);
}

type Props = {
  /** Remaining ledgers until the shipment's expiry ledger (#400). */
  expiresInLedgers?: number;
  /** True while a supplier proposal still awaits the buyer's funding (#399). */
  pendingFunding?: boolean;
};

export function ExpiryCountdown({ expiresInLedgers, pendingFunding }: Props) {
  if (pendingFunding) {
    return (
      <span className="expiry-pill expiry-pending" data-testid="expiry-pending">
        Awaiting your funding
      </span>
    );
  }
  const remaining = expiresInLedgers ?? 0;
  if (remaining <= 0) return null;
  const days = expiryDaysRemaining(remaining);
  return (
    <span className={`expiry-pill ${days <= 1 ? "expiry-urgent" : ""}`} data-testid="expiry-countdown">
      Expires in {days} {days === 1 ? "day" : "days"}
    </span>
  );
}
