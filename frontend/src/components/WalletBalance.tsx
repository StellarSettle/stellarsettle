import { useEffect, useState } from "react";
import { appNetwork } from "../lib/stellar";

const REFRESH_MS = 30_000;

function horizonBaseUrl() {
  return appNetwork === "mainnet"
    ? "https://horizon.stellar.org"
    : "https://horizon-testnet.stellar.org";
}

async function fetchNativeBalance(address: string): Promise<string> {
  const response = await fetch(`${horizonBaseUrl()}/accounts/${encodeURIComponent(address)}`);
  if (!response.ok) throw new Error("Horizon account lookup failed.");
  const account = await response.json() as { balances?: Array<{ asset_type: string; balance?: string }> };
  const native = account.balances?.find((balance) => balance.asset_type === "native");
  if (!native?.balance) throw new Error("No native balance reported.");
  return native.balance;
}

type Props = { address: string | null };

/**
 * Wallet status balance readout (#359): shows the available XLM for the
 * connected address next to it in the wallet status area. Displays "--" while
 * loading or when Horizon errors, and refreshes every 30 seconds.
 */
export function WalletBalance({ address }: Props) {
  const [balance, setBalance] = useState<string | null>(null);

  useEffect(() => {
    setBalance(null);
    if (!address) return;
    let cancelled = false;

    async function refresh() {
      try {
        const value = await fetchNativeBalance(address);
        if (!cancelled) setBalance(value);
      } catch {
        if (!cancelled) setBalance(null);
      }
    }

    void refresh();
    const interval = window.setInterval(refresh, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [address]);

  return (
    <span className="wallet-balance" data-testid="wallet-balance" title="Available XLM (Horizon)">
      {balance === null ? "--" : Number(balance).toFixed(2)} XLM
    </span>
  );
}
