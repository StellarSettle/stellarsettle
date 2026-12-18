import type { Shipment } from "./stellar";

export type ShipmentFilters = { query: string; status: string; role: "any" | "buyer" | "supplier"; from?: number; to?: number };

export function filterShipments(shipments: Shipment[], filters: ShipmentFilters, walletAddress?: string): Shipment[] {
  const query = filters.query.trim().toLowerCase();
  return shipments.filter((shipment) => {
    const matchesQuery = !query || [shipment.id, shipment.supplier, shipment.token].some((value) => value.toLowerCase().includes(query));
    const matchesStatus = !filters.status || filters.status === "any" || shipment.status.toLowerCase() === filters.status.toLowerCase();
    const matchesRole = filters.role === "any" || !walletAddress || (filters.role === "supplier" ? shipment.supplier === walletAddress : shipment.supplier !== walletAddress);
    const matchesFrom = filters.from === undefined || shipment.created_at >= filters.from;
    const matchesTo = filters.to === undefined || shipment.created_at <= filters.to;
    return matchesQuery && matchesStatus && matchesRole && matchesFrom && matchesTo;
  });
}

export function filtersToSearchParams(filters: ShipmentFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.status && filters.status !== "any") params.set("status", filters.status);
  if (filters.role !== "any") params.set("role", filters.role);
  if (filters.from !== undefined) params.set("from", String(filters.from));
  if (filters.to !== undefined) params.set("to", String(filters.to));
  return params;
}
