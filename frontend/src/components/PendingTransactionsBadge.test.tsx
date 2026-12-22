import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PendingTransactionsBadge } from "./PendingTransactionsBadge";
import { beginPendingTransaction, subscribeToPendingTransactions } from "../lib/pendingTransactions";

describe("PendingTransactionsBadge", () => {
  afterEach(() => {
    // Drain any pending handles left by a failed test.
    for (let i = 0; i < 50; i += 1) beginPendingTransaction()();
  });

  it("stays hidden while nothing is pending and tracks increments and decrements", () => {
    const { unmount } = render(<PendingTransactionsBadge />);
    expect(screen.queryByTestId("pending-transactions-badge")).toBeNull();

    let release = () => {};
    let releaseSecond = () => {};
    act(() => {
      release = beginPendingTransaction();
    });
    expect(screen.getByTestId("pending-transactions-badge").textContent).toContain("1");

    act(() => {
      releaseSecond = beginPendingTransaction();
    });
    expect(screen.getByTestId("pending-transactions-badge").textContent).toContain("2");

    act(() => {
      release();
      releaseSecond();
    });
    expect(screen.queryByTestId("pending-transactions-badge")).toBeNull();
    unmount();
  });

  it("exposes the count to subscribers reactively", () => {
    const seen: number[] = [];
    const unsubscribe = subscribeToPendingTransactions((count) => seen.push(count));
    const release = beginPendingTransaction();
    release();
    unsubscribe();
    expect(seen).toEqual([0, 1, 0]);
  });
});
