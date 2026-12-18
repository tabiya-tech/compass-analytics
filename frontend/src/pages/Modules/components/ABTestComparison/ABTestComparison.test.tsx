import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@/_test_utilities/test-utils";
import type { BuildYourProfileResponse } from "@/analytics/analytics.types";
import { formatMinutesDuration, formatNumber, percentageOf } from "@/components/charts/chart-scale";
import { DATA_TEST_ID as PANEL_TEST_ID } from "@/components/shared/Panel";
import { ABTestComparison, DATA_TEST_ID } from "./ABTestComparison";
import { COMPASS_LITE_AB_TEST, WELCOME_MESSAGE_AB_TEST, WELCOME_MESSAGE_ARMS } from "./fixtures";

/** A cell's text: the figure, then its share. */
function withShare(value: number, share: number): string {
  return `${formatNumber(value)}${share}%`;
}

function reachedWithShare(figures: BuildYourProfileResponse, phaseId: string): string {
  const reached = figures.phases.find((phase) => phase.id === phaseId)!.reached;
  return withShare(reached, percentageOf(reached, figures.summary.started_users));
}

function rowCells(rowId: string): string[] {
  const row = screen.getAllByTestId(DATA_TEST_ID.ROW).find((candidate) => candidate.dataset.row === rowId)!;
  return within(row)
    .getAllByRole("cell")
    .slice(1)
    .map((cell) => cell.textContent ?? "");
}

describe("ABTestComparison", () => {
  it("should show a column per arm of the A/B test", () => {
    // GIVEN an A/B test with two arms
    const givenArms = WELCOME_MESSAGE_ARMS;

    // WHEN its arms are compared
    render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={givenArms}
      />
    );

    // THEN expect a column per arm, in order
    expect(screen.getAllByTestId(DATA_TEST_ID.ARM_HEADER).map((header) => header.textContent)).toEqual(
      givenArms.map((arm) => arm.arm)
    );
    // AND how many users were exposed to each
    expect(rowCells("exposed")).toEqual(givenArms.map((arm) => formatNumber(arm.exposedUsers)));
  });

  it("should compare how far each arm's users got, as shares of those who started", () => {
    // GIVEN two arms whose users got further in one than in the other
    const givenArms = WELCOME_MESSAGE_ARMS;
    const givenFigures = givenArms.map((arm) => arm.buildYourProfile!);

    // WHEN their arms are compared
    render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={givenArms}
      />
    );

    // THEN expect each arm's starters, with their share of the arm's exposed users
    expect(rowCells("started")).toEqual(
      givenFigures.map(({ summary }) => withShare(summary.started_users, Math.round(summary.started_percentage)))
    );
    // AND each arm's users who reached a stage, with their share of its starters
    expect(rowCells("experiences")).toEqual(givenFigures.map((figures) => reachedWithShare(figures, "experiences")));
    expect(rowCells("skills")).toEqual(givenFigures.map((figures) => reachedWithShare(figures, "skills")));
    expect(rowCells("completed")).toEqual(
      givenFigures.map(({ summary }) =>
        withShare(summary.completed_users, percentageOf(summary.completed_users, summary.started_users))
      )
    );
    // AND how long completing took in each
    expect(rowCells("avgTime")).toEqual(
      givenFigures.map(({ summary }) => formatMinutesDuration(summary.avg_completion_minutes))
    );
  });

  it("should show an arm's figures as unavailable rather than as zeroes when they could not be loaded", () => {
    // GIVEN an arm whose figures could not be loaded
    const givenArms = [WELCOME_MESSAGE_ARMS[0], { ...WELCOME_MESSAGE_ARMS[1], buildYourProfile: null }];

    // WHEN the arms are compared
    render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={givenArms}
      />
    );

    // THEN expect that arm's figures to be marked unavailable, in every row but the exposed users
    expect(screen.getAllByTestId(DATA_TEST_ID.UNAVAILABLE)).toHaveLength(
      screen.getAllByTestId(DATA_TEST_ID.ROW).length - 1
    );
    expect(rowCells("exposed")).toEqual(givenArms.map((arm) => formatNumber(arm.exposedUsers)));
  });

  it("should show placeholders while an arm's figures are still loading", () => {
    // GIVEN arms whose figures are still loading
    const givenArms = WELCOME_MESSAGE_ARMS.map((arm) => ({ ...arm, buildYourProfile: null }));

    // WHEN the arms are compared
    render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={givenArms}
        isLoading
      />
    );

    // THEN expect the panel not to be dimmed, since there are no figures to dim
    expect(screen.getByTestId(DATA_TEST_ID.PANEL)).not.toHaveAttribute("aria-busy");
    // AND placeholders in every row but the exposed users, not the unavailable mark
    expect(screen.getAllByTestId(DATA_TEST_ID.LOADING)).toHaveLength(
      (screen.getAllByTestId(DATA_TEST_ID.ROW).length - 1) * givenArms.length
    );
    expect(screen.queryByTestId(DATA_TEST_ID.UNAVAILABLE)).not.toBeInTheDocument();
  });

  it("should dim the figures while they are being refreshed", () => {
    // GIVEN arms whose figures are being refreshed
    const givenArms = WELCOME_MESSAGE_ARMS;

    // WHEN the arms are compared
    render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={givenArms}
        isLoading
      />
    );

    // THEN expect the panel to be marked busy, with the previous figures still shown
    expect(screen.getByTestId(DATA_TEST_ID.PANEL)).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByTestId(DATA_TEST_ID.LOADING)).not.toBeInTheDocument();
  });

  it("should let the user pick among several A/B tests, and only then", () => {
    // GIVEN a single A/B test
    const { rerender } = render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect it to be shown as selected, with nothing else to pick
    const select = screen.getByTestId(DATA_TEST_ID.AB_TEST_SELECT);
    expect(select).toHaveTextContent(WELCOME_MESSAGE_AB_TEST.ab_test_key);
    expect(select).toBeDisabled();

    // WHEN there are two
    rerender(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST, COMPASS_LITE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect the user to be able to pick the other
    expect(screen.getByTestId(DATA_TEST_ID.AB_TEST_SELECT)).toBeEnabled();
  });

  it("should explain how users count in a session-based A/B test, and only there", () => {
    // GIVEN a user-based A/B test
    const { rerender } = render(
      <ABTestComparison
        abTests={[WELCOME_MESSAGE_AB_TEST]}
        selectedABTest={WELCOME_MESSAGE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect no explanation
    expect(screen.queryByTestId(PANEL_TEST_ID.FOOTNOTE)).not.toBeInTheDocument();

    // WHEN a session-based A/B test is compared
    rerender(
      <ABTestComparison
        abTests={[COMPASS_LITE_AB_TEST]}
        selectedABTest={COMPASS_LITE_AB_TEST}
        onSelectABTest={vi.fn()}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect it explained that a user counts in each arm they had a session in
    expect(screen.getByTestId(PANEL_TEST_ID.FOOTNOTE)).toHaveTextContent(/each arm they had a session in/i);
  });
});
