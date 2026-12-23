import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ExpiryCountdown, expiryDaysRemaining } from "./ExpiryCountdown";

describe("ExpiryCountdown (#400)", () => {
  afterEach(() => cleanup());

  it("converts remaining ledgers into whole days", () => {
    expect(expiryDaysRemaining(17_280)).toBe(1);
    expect(expiryDaysRemaining(2 * 17_280)).toBe(2);
    expect(expiryDaysRemaining(1)).toBe(1);
    expect(expiryDaysRemaining(0)).toBe(0);
  });

  it("shows an 'Expires in X days' countdown", () => {
    render(<ExpiryCountdown expiresInLedgers={2 * 17_280} />);
    expect(screen.getByTestId("expiry-countdown").textContent).toBe("Expires in 2 days");
  });

  it("uses the singular form for a single day", () => {
    render(<ExpiryCountdown expiresInLedgers={17_280} />);
    expect(screen.getByTestId("expiry-countdown").textContent).toBe("Expires in 1 day");
  });

  it("renders nothing when there is no remaining expiry window", () => {
    const { container } = render(<ExpiryCountdown expiresInLedgers={0} />);
    expect(container.textContent).toBe("");
  });

  it("flags supplier proposals that still need funding (#399)", () => {
    render(<ExpiryCountdown expiresInLedgers={5 * 17_280} pendingFunding />);
    expect(screen.getByTestId("expiry-pending").textContent).toBe("Awaiting your funding");
  });
});
