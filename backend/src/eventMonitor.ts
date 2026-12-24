import type { rpc } from "@stellar/stellar-sdk";

type EventsPage = Awaited<ReturnType<rpc.Server["getEvents"]>>;
export type ContractEvent = EventsPage["events"][number];
export type RetentionGap = { fromLedger: number; toLedger: number };
export type ScanCheckpoint = { lastScannedLedger?: number; retentionGap?: RetentionGap };
export type PartialDisputeOpened = {
  shipmentId: string;
  milestoneIndex: number;
  disputedAmount: bigint;
  undisputedAmount: bigint;
};
export type AuditLogEntry = {
  eventType: string;
  shipmentId: string | null;
  actor: string | null;
  timestamp: string;
  ledgerSequence: number;
};
type RpcClient = Pick<rpc.Server, "getHealth" | "getEvents">;
type Logger = { info(data: object, message: string): void; warn(data: object, message: string): void };

const PARTIAL_DISPUTE_TOPIC = "PartialDisputeOpened";

function toBigInt(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) return BigInt(value.trim());
  if (value && typeof value === "object" && "toString" in value) {
    const text = String(value);
    if (/^-?\d+$/.test(text)) return BigInt(text);
  }
  throw new Error(`Cannot decode integer value: ${String(value)}`);
}

function toNumber(value: unknown): number {
  const n = Number(toBigInt(value));
  if (!Number.isSafeInteger(n)) throw new Error(`Integer out of safe range: ${String(value)}`);
  return n;
}

function toText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toString" in value) return String(value);
  throw new Error(`Cannot decode string value: ${String(value)}`);
}

// Decodes a PartialDisputeOpened contract event into its domain payload.
// Returns undefined for any other event type so callers can ignore it.
export function decodePartialDisputeOpened(event: ContractEvent): PartialDisputeOpened | undefined {
  const topics = (event as { topic?: unknown[] }).topic ?? [];
  const isPartialDispute = topics.some((topic) => {
    try {
      return toText(topic) === PARTIAL_DISPUTE_TOPIC;
    } catch {
      return false;
    }
  });
  if (!isPartialDispute) return undefined;

  const value = (event as { value?: unknown }).value;
  const fields = Array.isArray(value)
    ? value
    : value && typeof value === "object" && "map" in value
      ? (value as { map: unknown[] }).map
      : undefined;
  if (!fields || fields.length < 4) {
    throw new Error("PartialDisputeOpened event is missing required fields");
  }

  const [shipmentId, milestoneIndex, disputedAmount, undisputedAmount] = fields;
  return {
    shipmentId: toText(shipmentId),
    milestoneIndex: toNumber(milestoneIndex),
    disputedAmount: toBigInt(disputedAmount),
    undisputedAmount: toBigInt(undisputedAmount),
  };
}

// Builds an audit log row for any processed Soroban event. Best-effort: fields
// that cannot be decoded are recorded as null rather than failing the scan.
export function buildAuditLogEntry(event: ContractEvent): AuditLogEntry {
  const topics = (event as { topic?: unknown[] }).topic ?? [];
  let eventType = "unknown";
  let actor: string | null = null;
  let shipmentId: string | null = null;

  if (topics.length > 0) {
    try {
      eventType = toText(topics[0]);
    } catch {
      eventType = "unknown";
    }
  }
  if (topics.length > 1) {
    try {
      actor = toText(topics[1]);
    } catch {
      actor = null;
    }
  }

  const partialDispute = decodePartialDisputeOpened(event);
  if (partialDispute) {
    shipmentId = partialDispute.shipmentId;
  } else {
    const value = (event as { value?: unknown }).value;
    const fields = Array.isArray(value)
      ? value
      : value && typeof value === "object" && "map" in value
        ? (value as { map: unknown[] }).map
        : undefined;
    if (fields && fields.length > 0) {
      try {
        shipmentId = toText(fields[0]);
      } catch {
        shipmentId = null;
      }
    }
  }

  const rawTimestamp = (event as { ledgerClosedAt?: unknown }).ledgerClosedAt;
  const timestamp = typeof rawTimestamp === "string" && rawTimestamp.length > 0
    ? rawTimestamp
    : new Date().toISOString();

  return {
    eventType,
    shipmentId,
    actor,
    timestamp,
    ledgerSequence: event.ledger,
  };
}

export const RETRY_DEFAULTS = { maxAttempts: 4, baseDelayMs: 250 };

// Retries fn up to maxAttempts times with exponential backoff on any error.
// The first attempt is attempt 1; retries start at attempt 2.
async function withRetry<T>(
  fn: () => Promise<T>,
  log: Logger,
  context: string,
  { maxAttempts, baseDelayMs } = RETRY_DEFAULTS,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxAttempts) throw err;
      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      log.warn(
        { context, attempt, maxAttempts, delayMs, error: String(err) },
        "Transient RPC error; retrying with backoff",
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export class EventMonitor {
  private checkpoint: ScanCheckpoint;
  private range?: { start: number; end: number; cursor?: string };
  private initialized = false;
  private target?: number;
  private startupComplete = false;

  constructor(private readonly options: {
    rpc: RpcClient;
    contractId: string;
    checkpoint: ScanCheckpoint;
    startLedger?: number;
    backfillFromLedger?: number;
    maxPages: number;
    save: (checkpoint: ScanCheckpoint) => void;
    process: (event: ContractEvent) => void;
    recordAudit?: (entry: AuditLogEntry) => void;
    log: Logger;
    retry?: { maxAttempts: number; baseDelayMs: number };
  }) {
    this.checkpoint = { ...options.checkpoint };
  }

  get lastScannedLedger(): number | undefined { return this.checkpoint.lastScannedLedger; }

  get backfill() {
    return {
      status: !this.initialized ? "pending" : this.startupComplete ? "complete" : "running",
      targetLedger: this.target ?? null,
      retentionGap: this.checkpoint.retentionGap ?? null,
    };
  }

  // Each pass has a fixed page budget. Unfinished pagination continues on the
  // next timer tick; a restart safely replays the unfinished ledger chunk.
  async scan(): Promise<void> {
    const retry = this.options.retry ?? RETRY_DEFAULTS;
    const health = await withRetry(
      () => this.options.rpc.getHealth(),
      this.options.log, "getHealth", retry,
    );
    const { oldestLedger, latestLedger } = health;
    if (health.status !== "healthy" || !Number.isSafeInteger(oldestLedger) ||
        !Number.isSafeInteger(latestLedger) || oldestLedger < 1 || latestLedger < oldestLedger) {
      throw new Error("RPC did not provide a valid retained ledger window");
    }

    if (!this.initialized) {
      const from = this.options.backfillFromLedger ??
        ((this.options.startLedger ?? this.checkpoint.lastScannedLedger ?? Math.max(0, latestLedger - 10)) + 1);
      this.checkpoint = { ...this.checkpoint, lastScannedLedger: from - 1 };
      this.target = latestLedger;
      this.initialized = true;
      this.options.log.info({ fromLedger: from, targetLedger: latestLedger }, "Starting bounded event backfill");
    }

    let next = this.range?.start ?? (this.checkpoint.lastScannedLedger! + 1);
    if (next < oldestLedger) {
      const gap = { fromLedger: next, toLedger: oldestLedger - 1 };
      // Keep this warning in health/checkpoint state even after catching up.
      // Logs retain the individual intervals if another retention gap occurs.
      const state = { ...this.checkpoint, retentionGap: gap };
      this.options.log.warn({ ...gap, oldestLedger, latestLedger },
        "Event history gap exceeds RPC retention; missing ledgers cannot be recovered from this RPC");
      this.options.save(state);
      this.checkpoint = state;
      this.range = { start: oldestLedger, end: Math.min(oldestLedger + 1000, latestLedger + 1) };
      next = oldestLedger;
    }

    const filters = [{ type: "contract" as const, contractIds: [this.options.contractId] }];
    for (let pages = 0; pages < this.options.maxPages && next <= latestLedger; pages++) {
      this.range ??= { start: next, end: Math.min(next + 1000, latestLedger + 1) };
      const range = this.range;
      const page = range.cursor
        ? await withRetry(() => this.options.rpc.getEvents({ cursor: range.cursor, filters, limit: 100 }), this.options.log, "getEvents", retry)
        : await withRetry(() => this.options.rpc.getEvents({ startLedger: range.start, endLedger: range.end, filters, limit: 100 }), this.options.log, "getEvents", retry);
      let reachedEnd = false;
      for (const event of page.events) {
        // Cursor requests cannot also carry endLedger. Stop at the captured
        // exclusive bound, even if the RPC now includes newer ledgers.
        if (event.ledger >= range.end) { reachedEnd = true; break; }
        if (!Number.isSafeInteger(event.ledger) || event.ledger < range.start) {
          throw new Error("RPC returned an event outside the requested ledger range");
        }
        const partialDispute = decodePartialDisputeOpened(event);
        if (partialDispute) {
          this.options.log.info(
            { ...partialDispute, ledger: event.ledger },
            "Decoded PartialDisputeOpened event",
          );
        }
        this.options.recordAudit?.(buildAuditLogEntry(event));
        this.options.process(event);
      }
      if (reachedEnd || page.events.length < 100) {
        const state = { ...this.checkpoint, lastScannedLedger: range.end - 1

/* … truncated 770 chars — edit only what you need near the top … */
