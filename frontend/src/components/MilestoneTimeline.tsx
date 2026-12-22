import { AlertTriangle, Check, LoaderCircle } from "lucide-react";

export type TimelineMilestone = {
  name: string;
  status: string;
};

type Props = {
  milestones: TimelineMilestone[];
  /**
   * Keyboard/pointer selection handler for a milestone entry. Invoked when a
   * focused milestone receives Enter or Space (#352).
   */
  onSelectMilestone?: (index: number, milestone: TimelineMilestone) => void;
  /**
   * When provided together with `onMilestoneAction`, every milestone renders a
   * real <button>, so Enter/Space activation comes from the platform for free.
   */
  actionLabel?: string;
  onMilestoneAction?: (index: number, milestone: TimelineMilestone) => void;
};

export function MilestoneTimeline({
  milestones,
  onSelectMilestone,
  actionLabel,
  onMilestoneAction,
}: Props) {
  const activeIndex = milestones.findIndex((m) => m.status === "InProgress" || m.status === "ProofSubmitted");
  const showAction = Boolean(actionLabel && onMilestoneAction);

  return (
    <ol className="milestone-timeline" data-testid="milestone-timeline">
      {milestones.map((milestone, index) => {
        const completed = milestone.status === "Completed" || milestone.status === "Confirmed";
        const disputed = milestone.status === "Disputed";
        const inProgress = index === activeIndex;
        const className = inProgress ? "milestone-timeline__item milestone-timeline__item--active" : "milestone-timeline__item";
        const description = `${milestone.name}, ${milestone.status}`;
        return (
          <li
            key={`${milestone.name}-${index}`}
            className={className}
            tabIndex={0}
            aria-current={inProgress ? "step" : undefined}
            aria-label={description}
            data-testid={`milestone-timeline-item-${index}`}
            onKeyDown={(event) => {
              // Milestone entries are reachable with Tab; Enter/Space select them.
              if (event.key !== "Enter" && event.key !== " ") return;
              if (event.target === event.currentTarget) event.preventDefault();
              onSelectMilestone?.(index, milestone);
            }}
          >
            <span className="milestone-timeline__icon" aria-hidden="true">
              {completed && <Check data-testid="icon-completed" size={16} />}
              {disputed && <AlertTriangle data-testid="icon-disputed" size={16} />}
              {!completed && !disputed && inProgress && <LoaderCircle data-testid="icon-in-progress" size={16} />}
            </span>
            <span className="milestone-timeline__name">{milestone.name}</span>
            {showAction && (
              <button
                type="button"
                className="milestone-timeline__action"
                onClick={() => onMilestoneAction?.(index, milestone)}
              >
                {actionLabel}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
