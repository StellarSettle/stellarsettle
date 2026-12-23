import { useEffect, useState } from "react";
import { ArrowUpRight, Inbox, LoaderCircle } from "lucide-react";
import { acceptShipment, getPendingProposals, type Wallet } from "../lib/stellar";
import { errorMessage } from "../lib/format";

type Props = {
  wallet: Wallet | null;
  onStart: () => void;
  onAccepted: (shipmentId: string, hash: string) => Promise<void> | void;
  onError: (message: string) => void;
};

/**
 * #399: supplier-created shipment proposals waiting for the connected buyer
 * to fund the escrow. Each row exposes the buyer's `accept_shipment` approval.
 */
export function PendingProposals({ wallet, onStart, onAccepted, onError }: Props) {
  const [proposalIds, setProposalIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!wallet) {
      setProposalIds([]);
      return;
    }
    setLoading(true);
    if (typeof getPendingProposals !== "function") {
      setLoading(false);
      return;
    }
    getPendingProposals(wallet.address)
      .then((ids) => {
        if (!cancelled) setProposalIds(ids);
      })
      .catch(() => {
        if (!cancelled) setProposalIds([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wallet]);

  async function handleAccept(shipmentId: string) {
    if (!wallet) return;
    setAcceptingId(shipmentId);
    onStart();
    try {
      const hash = await acceptShipment(wallet, shipmentId);
      setProposalIds((ids) => ids.filter((id) => id !== shipmentId));
      await onAccepted(shipmentId, hash);
    } catch (cause) {
      onError(errorMessage(cause, "Shipment approval failed."));
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <section className="panel proposals-panel" id="proposals" aria-label="Pending supplier proposals">
      <div className="panel-heading">
        <div><div className="section-kicker">SUPPLIER PROPOSALS</div><h2>Pending your approval</h2></div>
        <span className="chain-badge"><span />BUYER</span>
      </div>
      {!wallet ? (
        <div className="empty-events"><span className="empty-icon subtle-icon"><Inbox size={21} /></span><strong>Connect a wallet to review supplier proposals</strong><span>Supplier-created shipments appear here until you fund their escrow.</span></div>
      ) : loading ? (
        <div className="empty-events"><LoaderCircle className="spin" size={18} /><strong>Loading proposals…</strong></div>
      ) : proposalIds.length === 0 ? (
        <div className="empty-events"><span className="empty-icon subtle-icon"><Inbox size={21} /></span><strong>No pending proposals</strong><span>Suppliers can propose shipments for you to approve and fund.</span></div>
      ) : (
        <ul className="proposal-list">
          {proposalIds.map((shipmentId) => (
            <li key={shipmentId} className="proposal-row">
              <span className="proposal-id">{shipmentId}</span>
              <button
                type="button"
                className="primary-button"
                disabled={acceptingId === shipmentId}
                onClick={() => void handleAccept(shipmentId)}
              >
                {acceptingId === shipmentId ? <LoaderCircle className="spin" size={15} /> : <ArrowUpRight size={15} />}
                {acceptingId === shipmentId ? "Funding" : "Approve & fund"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
