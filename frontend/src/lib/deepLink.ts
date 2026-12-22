/**
 * Deep-link helpers for /shipments/:id URLs (#356).
 *
 * The frontend has no router library: routing is hand-rolled around
 * `window.location.pathname`. These helpers keep the URL <-> shipment mapping in
 * one place so hard refreshes and direct navigation land on the right shipment.
 */

const SHIPMENT_PATH = /^\/shipments\/([^/]+)\/?$/;

/** Returns the shipment id encoded in a path like `/shipments/ABC123`, or null. */
export function shipmentIdFromPath(path: string): string | null {
  const match = SHIPMENT_PATH.exec(path.replace(/\/+$/, "") || "/");
  return match ? decodeURIComponent(match[1]) : null;
}

/** Canonical deep-link path for a shipment detail view. */
export function pathForShipment(shipmentId: string): string {
  return `/shipments/${encodeURIComponent(shipmentId)}`;
}

/** Updates the address bar without reloading, so in-app lookups stay shareable. */
export function syncShipmentPath(shipmentId: string | null) {
  const target = shipmentId ? pathForShipment(shipmentId) : "/";
  if (window.location.pathname !== target) {
    window.history.pushState(null, "", target);
  }
}
