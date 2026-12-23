import type { Shipment } from "../lib/stellar";
import { formatUsdc } from "../lib/format";

type Props = {
  shipment: Shipment;
  progressPercent: number;
  onConfirmMilestone?: () => void;
};

export function ShipmentCard({ shipment, progressPercent, onConfirmMilestone }: Props) {
  const tags = shipment.tags ?? [];
  const amount = (shipment as Shipment & { amount?: number | string }).amount;

  return (
    <article className="shipment-card" data-testid="shipment-card">
      <header>
        <h3>{shipment.id}</h3>
        <span className={`status-pill ${shipment.status.toLowerCase()}`}>{shipment.status}</span>
      </header>
      {amount !== undefined && amount !== null && (
        <p className="shipment-card__amount" data-testid="shipment-amount">
          {formatUsdc(amount)}
        </p>
      )}
      {tags.length > 0 && (
        <ul className="shipment-card__tags" data-testid="shipment-tags">
          {tags.map((tag) => (
            <li key={tag} className="tag-chip" data-testid="shipment-tag">
              {tag}
            </li>
          ))}
        </ul>
      )}
      <div
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="shipment-card__progress"
      >
        <div className="shipment-card__progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>
      {onConfirmMilestone && (
        <button type="button" onClick={onConfirmMilestone}>
          Confirm milestone
        </button>
      )}
    </article>
  );
}