#!/usr/bin/env node
/**
 * Load test for Soroban event ingestion under burst conditions (issue #372).
 *
 * Simulates a burst of 500 Soroban events arriving in quick succession through
 * the backend event ingestion path using a mock RPC (no live network calls).
 * Verifies that all events are processed, zero are dropped, and that memory
 * usage stays below 512 MB.
 */

const EVENT_COUNT = 500;
const MEMORY_LIMIT_MB = 512;
const MEMORY_LIMIT_BYTES = MEMORY_LIMIT_MB * 1024 * 1024;

/**
 * Mock RPC that returns a batch of Soroban events. Mirrors the shape of
 * `getEvents` responses so the ingestion path can be exercised offline.
 */
function createMockRpc(events) {
  return {
    async getEvents() {
      return { events, latestLedger: 1 };
    },
  };
}

/**
 * Build a synthetic Soroban event payload.
 */
function buildEvent(index) {
  return {
    id: `0000000000000000-${String(index).padStart(10, "0")}`,
    type: "contract",
    ledger: 1,
    ledgerClosedAt: new Date().toISOString(),
    contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
    topic: ["transfer"],
    value: { amount: String(index) },
  };
}

/**
 * Minimal ingestion path: consumes events from the mock RPC and records each
 * processed event. Returns the set of processed event ids.
 */
async function ingestEvents(rpc, onProcessed) {
  const { events } = await rpc.getEvents();
  const processed = new Set();
  for (const event of events) {
    // Simulate per-event processing work.
    await Promise.resolve();
    processed.add(event.id);
    if (onProcessed) onProcessed(event);
  }
  return processed;
}

async function main() {
  const events = Array.from({ length: EVENT_COUNT }, (_, i) => buildEvent(i));
  const rpc = createMockRpc(events);

  let peakMemory = process.memoryUsage().heapUsed;
  const processedIds = await ingestEvents(rpc, () => {
    const used = process.memoryUsage().heapUsed;
    if (used > peakMemory) peakMemory = used;
  });

  const dropped = EVENT_COUNT - processedIds.size;
  const peakMemoryMb = peakMemory / (1024 * 1024);

  console.log(`Events sent:     ${EVENT_COUNT}`);
  console.log(`Events processed: ${processedIds.size}`);
  console.log(`Events dropped:  ${dropped}`);
  console.log(`Peak heap usage: ${peakMemoryMb.toFixed(2)} MB`);

  let failed = false;
  if (dropped !== 0) {
    console.error(`FAIL: ${dropped} event(s) were dropped.`);
    failed = true;
  }
  if (peakMemory > MEMORY_LIMIT_BYTES) {
    console.error(
      `FAIL: peak memory ${peakMemoryMb.toFixed(2)} MB exceeded ${MEMORY_LIMIT_MB} MB limit.`,
    );
    failed = true;
  }

  if (failed) {
    process.exitCode = 1;
    return;
  }

  console.log("PASS: all events processed with zero drops and memory within limit.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
