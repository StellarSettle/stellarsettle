import { useCallback, useEffect, useState } from 'react';
import { formatUsdc } from '../lib/format';

export interface SupplierSummary {
  confirmedPendingClaim: number;
  totalClaimableUsdc: string | number;
  nextExpectedPayout: string | number | null;
  nextExpectedPayoutDate?: string | null;
  readyMilestones: number;
}

interface SupplierSummaryCardProps {
  supplierId: string;
  apiBaseUrl?: string;
  onClaim?: (supplierId: string) => Promise<void> | void;
  refreshKey?: number;
}

const DEFAULT_API_BASE_URL = '/api';

export default function SupplierSummaryCard({
  supplierId,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  onClaim,
  refreshKey = 0,
}: SupplierSummaryCardProps) {
  const [summary, setSummary] = useState<SupplierSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${apiBaseUrl}/suppliers/${encodeURIComponent(supplierId)}/summary`,
      );
      if (!response.ok) {
        throw new Error(`Failed to load supplier summary (${response.status})`);
      }
      const data = (await response.json()) as SupplierSummary;
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier summary');
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, supplierId]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary, refreshKey]);

  const handleClaim = useCallback(async () => {
    if (!summary || summary.readyMilestones <= 0 || claiming) return;
    setClaiming(true);
    setClaimError(null);
    try {
      if (onClaim) {
        await onClaim(supplierId);
      } else {
        const response = await fetch(
          `${apiBaseUrl}/suppliers/${encodeURIComponent(supplierId)}/claim`,
          { method: 'POST' },
        );
        if (!response.ok) {
          throw new Error(`Claim failed (${response.status})`);
        }
      }
      await fetchSummary();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setClaiming(false);
    }
  }, [apiBaseUrl, claiming, fetchSummary, onClaim, supplierId, summary]);

  const displayValue = (value: string | number | null | undefined, formatter?: (v: string | number) => string) => {
    if (loading || value === null || value === undefined) return '--';
    return formatter ? formatter(value) : String(value);
  };

  const readyMilestones = summary?.readyMilestones ?? 0;
  const canClaim = !loading && !claiming && readyMilestones > 0;

  return (
    <section className="supplier-summary-card" aria-label="Supplier payout summary">
      <header className="supplier-summary-card__header">
        <h2>Payout Summary</h2>
      </header>

      {error ? (
        <p className="supplier-summary-card__error" role="alert">
          {error}
        </p>
      ) : (
        <dl className="supplier-summary-card__stats">
          <div className="supplier-summary-card__stat">
            <dt>Confirmed milestones pending claim</dt>
            <dd>{displayValue(summary?.confirmedPendingClaim)}</dd>
          </div>
          <div className="supplier-summary-card__stat">
            <dt>Total claimable</dt>
            <dd>{displayValue(summary?.totalClaimableUsdc, (v) => formatUsdc(v))}</dd>
          </div>
          <div className="supplier-summary-card__stat">
            <dt>Next expected payout</dt>
            <dd>
              {displayValue(summary?.nextExpectedPayout, (v) => formatUsdc(v))}
              {!loading && summary?.nextExpectedPayoutDate ? (
                <span className="supplier-summary-card__date">
                  {' '}
                  ({summary.nextExpectedPayoutDate})
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
      )}

      {claimError ? (
        <p className="supplier-summary-card__error" role="alert">
          {claimError}
        </p>
      ) : null}

      <button
        type="button"
        className="supplier-summary-card__claim"
        onClick={() => void handleClaim()}
        disabled={!canClaim}
      >
        {claiming ? 'Claiming…' : 'Claim payout'}
      </button>
    </section>
  );
}