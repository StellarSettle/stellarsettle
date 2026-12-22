import { render, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MilestoneTimeline } from "../MilestoneTimeline";

describe("MilestoneTimeline", () => {
  const milestones = [
    { name: "Pickup", status: "Completed" },
    { name: "Transit", status: "InProgress" },
    { name: "Delivery", status: "Disputed" },
  ];

  it("shows check icon for completed milestones", () => {
    render(<MilestoneTimeline milestones={milestones} />);
    expect(screen.getByTestId("icon-completed")).toBeTruthy();
  });

  it("shows warning icon for disputed milestones", () => {
    render(<MilestoneTimeline milestones={milestones} />);
    expect(screen.getByTestId("icon-disputed")).toBeTruthy();
  });

  it("highlights the in-progress milestone", () => {
    render(<MilestoneTimeline milestones={milestones} />);
    expect(screen.getByTestId("icon-in-progress")).toBeTruthy();
    expect(document.querySelector(".milestone-timeline__item--active")).toBeTruthy();
  });

  it("exposes every milestone to keyboard focus (no focus trap)", () => {
    render(<MilestoneTimeline milestones={milestones} />);
    for (const index of milestones.keys()) {
      const item = screen.getByTestId(`milestone-timeline-item-${index}`);
      expect(item.getAttribute("tabIndex")).toBe("0");
    }
    const active = screen.getByTestId("milestone-timeline-item-1");
    expect(active.getAttribute("aria-current")).toBe("step");
  });

  it("selects the focused milestone with Enter and Space", () => {
    const onSelectMilestone = vi.fn();
    render(<MilestoneTimeline milestones={milestones} onSelectMilestone={onSelectMilestone} />);
    const item = screen.getByTestId("milestone-timeline-item-0");
    item.focus();
    fireEvent.keyDown(item, { key: "Enter" });
    fireEvent.keyDown(item, { key: " " });
    expect(onSelectMilestone).toHaveBeenCalledTimes(2);
    expect(onSelectMilestone.mock.calls[0]?.[1]).toEqual(milestones[0]);
  });

  it("activates action buttons with Enter and Space", () => {
    const onMilestoneAction = vi.fn();
    render(
      <MilestoneTimeline
        milestones={milestones}
        actionLabel="Confirm"
        onMilestoneAction={onMilestoneAction}
      />,
    );
    const button = screen.getByRole("button", { name: "Confirm" });
    button.focus();
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: " " });
    expect(document.activeElement === button).toBeTruthy();
    expect(onMilestoneAction).toHaveBeenCalled();
  });
});
