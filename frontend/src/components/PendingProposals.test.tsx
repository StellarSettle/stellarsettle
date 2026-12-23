import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PendingProposals } from "./PendingProposals";
import { acceptShipment, getPendingProposals } from "../lib/stellar";
import { BUYER, walletFor } from "../test/fixtures";

vi.mock(import("../lib/stellar"), async (importOriginal) => ({
  ...(await importOriginal()),
  getPendingProposals: vi.fn(),
  acceptShipment: vi.fn(),
}));

describe("PendingProposals (#399)", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("prompts for a wallet when none is connected", () => {
    render(<PendingProposals wallet={null} onStart={vi.fn()} onAccepted={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByText("Connect a wallet to review supplier proposals")).toBeTruthy();
  });

  it("lists supplier-created shipments awaiting the buyer's approval", async () => {
    vi.mocked(getPendingProposals).mockResolvedValue(["PROP-1", "PROP-2"]);
    render(<PendingProposals wallet={walletFor(BUYER)} onStart={vi.fn()} onAccepted={vi.fn()} onError={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("PROP-1")).toBeTruthy());
    expect(screen.getByText("PROP-2")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /approve & fund/i }).length).toBe(2);
  });

  it("funds a proposal when the buyer approves it", async () => {
    vi.mocked(getPendingProposals).mockResolvedValue(["PROP-1"]);
    vi.mocked(acceptShipment).mockResolvedValue("abcdef0123456789");
    const wallet = walletFor(BUYER);
    const onStart = vi.fn();
    const onAccepted = vi.fn();
    render(<PendingProposals wallet={wallet} onStart={onStart} onAccepted={onAccepted} onError={vi.fn()} />);

    await waitFor(() => expect(screen.getByText("PROP-1")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /approve & fund/i }));

    expect(onStart).toHaveBeenCalled();
    await waitFor(() => expect(onAccepted).toHaveBeenCalledWith("PROP-1", "abcdef0123456789"));
    expect(acceptShipment).toHaveBeenCalledWith(wallet, "PROP-1");
    expect(screen.getByText("No pending proposals")).toBeTruthy();
  });

  it("surfaces contract errors to the dashboard notifier", async () => {
    vi.mocked(getPendingProposals).mockResolvedValue(["PROP-1"]);
    vi.mocked(acceptShipment).mockRejectedValue(new Error("ShipmentExpired"));
    const onError = vi.fn();
    render(<PendingProposals wallet={walletFor(BUYER)} onStart={vi.fn()} onAccepted={vi.fn()} onError={onError} />);

    await waitFor(() => expect(screen.getByText("PROP-1")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /approve & fund/i }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith("ShipmentExpired"));
    expect(screen.getByText("PROP-1")).toBeTruthy();
  });
});
