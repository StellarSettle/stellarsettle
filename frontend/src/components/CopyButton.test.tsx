import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CopyButton } from "./CopyButton";

describe("CopyButton", () => {
  it("copies the value with the async Clipboard API and notifies the caller", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const onCopied = vi.fn();
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    render(<CopyButton value="SHIP-ABC123" onCopied={onCopied} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy to clipboard" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("SHIP-ABC123"));
    expect(onCopied).toHaveBeenCalledWith("SHIP-ABC123");
    expect(screen.getByRole("tooltip").textContent).toBe("Copied!");
  });

  it("falls back without throwing when clipboard access is blocked", async () => {
    const onCopied = vi.fn();
    vi.stubGlobal("navigator", {});

    render(<CopyButton value="SHIP-ABC123" onCopied={onCopied} />);

    await expect(
      screen.getByRole("button", { name: "Copy to clipboard" }).click(),
    ).resolves.not.toThrow();
  });
});
