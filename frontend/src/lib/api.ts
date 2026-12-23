export const backendUrl = (import.meta.env.VITE_BACKEND_URL || "http://localhost:8787").replace(/\/$/, "");

export type ShipmentSearchResult = {
  shipmentId: string;
  buyer: string | null;
  supplier: string | null;
  lastLedger: number | null;
};

export async function searchShipments(query: string, signal?: AbortSignal): Promise<ShipmentSearchResult[]> {
  const response = await fetch(`${backendUrl}/v1/api/shipments/search?q=${encodeURIComponent(query)}&limit=10`, { signal });
  if (!response.ok) throw new Error("Shipment search failed.");
  return response.json() as Promise<ShipmentSearchResult[]>;
}

export type BuyerSummary = {
  activeShipments: number;
  totalInEscrow: number;
  releasedThisMonth: number;
};

export type SupplierSummary = {
  pendingClaimMilestones: number;
  totalClaimable: number;
  nextExpectedPayout: number | null;
};

export type SummaryState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${backendUrl}${path}`, { signal });
  if (!response.ok) throw new Error(`Request failed (${response.status}).`);
  return response.json() as Promise<T>;
}

export async function fetchBuyerSummary(address: string, signal?: AbortSignal): Promise<BuyerSummary> {
  return fetchJson<BuyerSummary>(`/v1/api/dashboard/buyer/${encodeURIComponent(address)}/summary`, signal);
}

export async function fetchSupplierSummary(address: string, signal?: AbortSignal): Promise<SupplierSummary> {
  return fetchJson<SupplierSummary>(`/v1/api/dashboard/supplier/${encodeURIComponent(address)}/summary`, signal);
}

export function createSummaryLoader<T>(
  fetcher: (signal?: AbortSignal) => Promise<T>,
): (signal?: AbortSignal) => Promise<SummaryState<T>> {
  return async (signal?: AbortSignal): Promise<SummaryState<T>> => {
    try {
      const data = await fetcher(signal);
      return { data, loading: false, error: null };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { data: null, loading: true, error: null };
      }
      const message = err instanceof Error ? err.message : "Failed to load summary.";
      return { data: null, loading: false, error: message };
    }
  };
}