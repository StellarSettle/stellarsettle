import { useCallback, useState } from "react";
import type { Wallet } from "../lib/stellar";
import { ShipmentRoleList } from "./ShipmentRoleList";
import { SupplierProfile } from "./SupplierProfile";
import { MilestoneTemplateManager } from "./MilestoneTemplateManager";
import { PartyTransferPanel } from "./PartyTransferPanel";
import { EmptyShipments } from "./EmptyShipments";
import { SkeletonShipmentDetail } from "./SkeletonShipmentDetail";
import { useToast } from "../lib/useToast";
import { contractErrorMessage, extractContractErrorCode } from "../lib/contractErrors";
import { formatUsdc } from "../lib/format";

export const MAX_SHIPMENT_TAGS = 8;
export const MAX_TAG_LENGTH = 24;

export interface ShipmentTag {
  label: string;
}

/**
 * Normalises user-entered tags: trims whitespace, drops empties, removes
 * duplicates (case-insensitively) and enforces the count/length limits.
 */
export function normalizeShipmentTags(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    const tag = entry.trim();
    if (!tag) continue;
    if (tag.length > MAX_TAG_LENGTH) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= MAX_SHIPMENT_TAGS) break;
  }
  return result;
}

export interface ShipmentDraft {
  tags: string[];
}

export interface ShipmentSummary {
  id: string;
  totalAmount: number;
  tags: string[];
}

export interface TransactionLifecycleCallbacks {
  onSubmitted: () => void;
  onConfirmed: (ledger: number) => void;
  onFailed: (error: unknown) => void;
}

export function ShipmentWorkbench({ wallet }: { wallet: Wallet | null }) {
  const { showToast } = useToast();
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0);

  const refreshSummaries = useCallback(() => {
    setSummaryRefreshKey((key) => key + 1);
  }, []);

  const transactionCallbacks: TransactionLifecycleCallbacks = {
    onSubmitted: () => {
      showToast("Transaction submitted");
    },
    onConfirmed: (ledger: number) => {
      showToast(`Confirmed in ledger ${ledger}`);
      refreshSummaries();
    },
    onFailed: (error: unknown) => {
      const code = extractContractErrorCode(error);
      showToast(contractErrorMessage(code));
    },
  };

  const addDraftTag = () => {
    const candidate = tagInput.trim();
    if (!candidate) return;
    if (candidate.length > MAX_TAG_LENGTH) {
      setTagError(`Tags must be ${MAX_TAG_LENGTH} characters or fewer`);
      return;
    }
    if (draftTags.length >= MAX_SHIPMENT_TAGS) {
      setTagError(`A shipment can have at most ${MAX_SHIPMENT_TAGS} tags`);
      return;
    }
    const next = normalizeShipmentTags([...draftTags, candidate]);
    if (next.length === draftTags.length) {
      setTagError("That tag has already been added");
      return;
    }
    setDraftTags(next);
    setTagInput("");
    setTagError(null);
  };

  const removeDraftTag = (tag: string) => {
    setDraftTags((current) => current.filter((item) => item !== tag));
    setTagError(null);
  };

  const handleCreateShipment = () => {
    const tags = normalizeShipmentTags(draftTags);
    const created: ShipmentSummary = {
      id: `shipment-${Date.now()}`,
      totalAmount: 0,
      tags,
    };
    setShipments((current) => [...current, created]);
    setDraftTags([]);
    setTagInput("");
    setTagError(null);
    refreshSummaries();
  };

  const hasShipments = shipments.length > 0;

  return (
    <div className="shipment-workbench" style={{ display: "grid", gap: 16, marginTop: 16 }}>
      <section
        className="shipment-tag-editor"
        aria-label="Shipment tags"
        data-summary-refresh-key={summaryRefreshKey}
      >
        <label htmlFor="shipment-tag-input">Tags (optional)</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            id="shipment-tag-input"
            type="text"
            value={tagInput}
            maxLength={MAX_TAG_LENGTH}
            placeholder="e.g. industry, region"
            onChange={(event) => setTagInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addDraftTag();
              }
            }}
          />
          <button type="button" onClick={addDraftTag}>
            Add tag
          </button>
          <button type="button" onClick={handleCreateShipment}>
            Create shipment
          </button>
        </div>
        {tagError ? (
          <p role="alert" className="shipment-tag-error">
            {tagError}
          </p>
        ) : null}
        {draftTags.length > 0 ? (
          <ul className="shipment-tag-chips" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {draftTags.map((tag) => (
              <li key={tag} className="shipment-tag-chip">
                {tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => removeDraftTag(tag)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      {isLoadingDetail ? (
        <SkeletonShipmentDetail />
      ) : hasShipments ? (
        <ShipmentRoleList
          wallet={wallet}
          shipments={shipments}
          transactionCallbacks={transactionCallbacks}
        />
      ) : (
        <EmptyShipments onCreateFirstShipment={handleCreateShipment} />
      )}
      {hasShipments ? (
        <ul className="shipment-tag-filter-chips" aria-label="Filter shipments by tag">
          {Array.from(new Set(shipments.flatMap((shipment) => shipment.tags))).map((tag) => (
            <li key={tag} className="shipment-tag-chip">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      {hasShipments ? (
        <p className="shipment-total-amount">
          Total in escrow: {formatUsdc(shipments.reduce((sum, s) => sum + s.totalAmount, 0))}
        </p>
      ) : null}
      <MilestoneTemplateManager wallet={wallet} transactionCallbacks={transactionCallbacks} />
      <SupplierProfile wallet={wallet} transactionCallbacks={transactionCallbacks} />
      <PartyTransferPanel wallet={wallet} transactionCallbacks={transactionCallbacks} />
    </div>
  );
}
