import { useEffect, useState } from 'react';
import { formatUsdc } from '../lib/format';

export interface BuyerSummary {
  activeShipments: number;
  totalInEscrow: number;
  totalReleasedThisMonth: number;
}

export interface BuyerSummaryCardProps {
  /** Increment or change this value to force a refetch (e.g. after creating a shipment or confirming a milestone). */
  refreshKey?: number | string;
  /** Optional API base URL override. */
  apiBaseUrl?: string;
  /** Optional custom fetcher, primarily for tests. */
  fetcher?: (signal?: AbortSignal) => Promise<BuyerSummary>;
}

const DEFAULT_API_BASE_URL = '/api';

async function defaultFetcher(
  apiBaseUrl: string,
  signal?: AbortSignal,
): Promise<BuyerSummary> {
  const response = await fetch(`${apiBaseUrl}/buyer/summary`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load buyer summary (${response.status})`);
  }

  const data = (await response.json()) as Partial<BuyerSummary>;

  return {
    activeShipments: Number(data.activeShipments ?? 0),
    totalInEscrow: Number(data.totalInEscrow ?? 0),
    totalReleasedThisMonth: Number(data.totalReleasedThisMonth ?? 0),
  };
}

export default function BuyerSummaryCard({
  refreshKey = 0,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  fetcher,
}: BuyerSummaryCardProps) {
  const [summary, setSummary] = useState<BuyerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    const load = fetcher
      ? fetcher(controller.signal)
      : defaultFetcher(apiBaseUrl, controller.signal);

    load
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load summary');
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [refreshKey, apiBaseUrl, fetcher]);

  const showPlaceholder = loading || summary === null;

  return (
    <section
      className="buyer-summary-card"
      aria-label="Buyer dashboard summary"
      aria-busy={loading}
    >
      <div className="buyer-summary-card__metric">
        <span className="buyer-summary-card__label">Active shipments</span>
        <span className="buyer-summary-card__value" data-testid="active-shipments">
          {showPlaceholder ? '--' : summary.activeShipments.toLocaleString()}
        </span>
      </div>

      <div className="buyer-summary-card__metric">
        <span className="buyer-summary-card__label">Total in escrow</span>
        <span className="buyer-summary-card__value" data-testid="total-in-escrow">
          {showPlaceholder ? '--' : formatUsdc(summary.totalInEscrow)}
        </span>
      </div>

      <div className="buyer-summary-card__metric">
        <span className="buyer-summary-card__label">Released this month</span>
        <span
          className="buyer-summary-card__value"
          data-testid="total-released-this-month"
        >
          {showPlaceholder ? '--' : formatUsdc(summary.totalReleasedThisMonth)}
        </span>
      </div>

      {error && !loading && (
        <p className="buyer-summary-card__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}