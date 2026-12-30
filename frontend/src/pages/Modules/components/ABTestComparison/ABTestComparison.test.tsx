import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@/_test_utilities/test-utils";
import { formatNumber } from "@/components/charts/chart-scale";
import { DATA_TEST_ID as PANEL_TEST_ID } from "@/components/shared/Panel";
import { ABTestComparison, DATA_TEST_ID, EXPOSED_ROW_ID, type ABTestComparisonProps } from "./ABTestComparison";
import { COMPASS_LITE_AB_TEST, GIVEN_ROWS, WELCOME_MESSAGE_AB_TEST, WELCOME_MESSAGE_ARMS } from "./fixtures";

const GIVEN_DESCRIPTION = "Build Your Profile for the users exposed to each arm";

function renderComparison(props: Partial<ABTestComparisonProps> = {}) {
  return render(
    <ABTestComparison
      abTests={[WELCOME_MESSAGE_AB_TEST]}
      selectedABTest={WELCOME_MESSAGE_AB_TEST}
      onSelectABTest={vi.fn()}
      description={GIVEN_DESCRIPTION}
      rows={GIVEN_ROWS}
      arms={WELCOME_MESSAGE_ARMS}
      {...props}
    />
  );
}

function rowCells(rowId: string): string[] {
  const row = screen.getAllByTestId(DATA_TEST_ID.ROW).find((candidate) => candidate.dataset.row === rowId)!;
  return within(row)
    .getAllByRole("cell")
    .slice(1)
    .map((cell) => cell.textContent ?? "");
}

describe("ABTestComparison", () => {
  it("should show a column per arm of the A/B test, and how many users were exposed to each", () => {
    // GIVEN an A/B test with two arms
    const givenArms = WELCOME_MESSAGE_ARMS;

    // WHEN its arms are compared
    renderComparison({ arms: givenArms });

    // THEN expect a column per arm, in order
    expect(screen.getAllByTestId(DATA_TEST_ID.ARM_HEADER).map((header) => header.textContent)).toEqual(
      givenArms.map((arm) => arm.arm)
    );
    // AND how many users were exposed to each, in the first row
    expect(screen.getAllByTestId(DATA_TEST_ID.ROW)[0].dataset.row).toBe(EXPOSED_ROW_ID);
    expect(rowCells(EXPOSED_ROW_ID)).toEqual(givenArms.map((arm) => formatNumber(arm.exposedUsers)));
  });

  it("should show each arm's figure in each row, with its share where it has one", () => {
    // GIVEN rows, and two arms with a figure in each
    const givenRows = GIVEN_ROWS;
    const givenArms = WELCOME_MESSAGE_ARMS;

    // WHEN the arms are compared
    renderComparison({ rows: givenRows, arms: givenArms });

    // THEN expect a row per given row, labelled, after the exposed users
    expect(screen.getAllByTestId(DATA_TEST_ID.ROW).map((row) => row.dataset.row)).toEqual([
      EXPOSED_ROW_ID,
      ...givenRows.map((row) => row.id),
    ]);
    givenRows.forEach((row) => expect(screen.getByText(row.label)).toBeInTheDocument());
    // AND each arm's figure, followed by its share where it has one
    givenRows.forEach((row) =>
      expect(rowCells(row.id)).toEqual(
        givenArms.map((arm) => {
          const figure = arm.figures![row.id];
          return figure.share === undefined ? figure.value : `${figure.value}${figure.share}%`;
        })
      )
    );
  });

  it("should describe the figures", () => {
    // GIVEN a description of the figures
    const givenDescription = GIVEN_DESCRIPTION;

    // WHEN the arms are compared
    renderComparison({ description: givenDescription });

    // THEN expect it shown
    expect(screen.getByText(givenDescription)).toBeInTheDocument();
  });

  it("should show an arm's figures as unavailable rather than as zeroes when they could not be loaded", () => {
    // GIVEN an arm whose figures could not be loaded
    const givenArms = [WELCOME_MESSAGE_ARMS[0], { ...WELCOME_MESSAGE_ARMS[1], figures: null }];

    // WHEN the arms are compared
    renderComparison({ arms: givenArms });

    // THEN expect that arm's figures to be marked unavailable, in every row but the exposed users
    expect(screen.getAllByTestId(DATA_TEST_ID.UNAVAILABLE)).toHaveLength(GIVEN_ROWS.length);
    expect(rowCells(EXPOSED_ROW_ID)).toEqual(givenArms.map((arm) => formatNumber(arm.exposedUsers)));
  });

  it("should show a figure an arm does not have as unavailable", () => {
    // GIVEN an arm with no figure for one row
    const [givenRow] = GIVEN_ROWS;
    const givenFigures = Object.fromEntries(
      Object.entries(WELCOME_MESSAGE_ARMS[1].figures!).filter(([rowId]) => rowId !== givenRow.id)
    );
    const givenArms = [WELCOME_MESSAGE_ARMS[0], { ...WELCOME_MESSAGE_ARMS[1], figures: givenFigures }];

    // WHEN the arms are compared
    renderComparison({ arms: givenArms });

    // THEN expect only that figure to be marked unavailable
    const [unavailable] = screen.getAllByTestId(DATA_TEST_ID.UNAVAILABLE);
    expect(screen.getAllByTestId(DATA_TEST_ID.UNAVAILABLE)).toHaveLength(1);
    expect(rowCells(givenRow.id)[1]).toBe(unavailable.textContent);
  });

  it("should show placeholders while the arms' figures are still loading", () => {
    // GIVEN arms whose figures are still loading
    const givenArms = WELCOME_MESSAGE_ARMS.map((arm) => ({ ...arm, figures: null }));

    // WHEN the arms are compared
    renderComparison({ arms: givenArms, isLoading: true });

    // THEN expect the panel not to be dimmed, since there are no figures to dim
    expect(screen.getByTestId(DATA_TEST_ID.PANEL)).not.toHaveAttribute("aria-busy");
    // AND placeholders in every row but the exposed users, not the unavailable mark
    expect(screen.getAllByTestId(DATA_TEST_ID.LOADING)).toHaveLength(GIVEN_ROWS.length * givenArms.length);
    expect(screen.queryByTestId(DATA_TEST_ID.UNAVAILABLE)).not.toBeInTheDocument();
  });

  it("should dim the figures while they are being refreshed", () => {
    // GIVEN arms whose figures are being refreshed
    const givenArms = WELCOME_MESSAGE_ARMS;

    // WHEN the arms are compared
    renderComparison({ arms: givenArms, isLoading: true });

    // THEN expect the panel to be marked busy, with the previous figures still shown
    expect(screen.getByTestId(DATA_TEST_ID.PANEL)).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByTestId(DATA_TEST_ID.LOADING)).not.toBeInTheDocument();
  });

  it("should let the user pick among several A/B tests, and only then", () => {
    // GIVEN a single A/B test
    const { rerender } = renderComparison();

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
        description={GIVEN_DESCRIPTION}
        rows={GIVEN_ROWS}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect the user to be able to pick the other
    expect(screen.getByTestId(DATA_TEST_ID.AB_TEST_SELECT)).toBeEnabled();
  });

  it("should explain how users count in a session-based A/B test, and only there", () => {
    // GIVEN a user-based A/B test
    const { rerender } = renderComparison();

    // THEN expect no explanation
    expect(screen.queryByTestId(PANEL_TEST_ID.FOOTNOTE)).not.toBeInTheDocument();

    // WHEN a session-based A/B test is compared
    rerender(
      <ABTestComparison
        abTests={[COMPASS_LITE_AB_TEST]}
        selectedABTest={COMPASS_LITE_AB_TEST}
        onSelectABTest={vi.fn()}
        description={GIVEN_DESCRIPTION}
        rows={GIVEN_ROWS}
        arms={WELCOME_MESSAGE_ARMS}
      />
    );

    // THEN expect it explained that a user counts in each arm they had a session in
    expect(screen.getByTestId(PANEL_TEST_ID.FOOTNOTE)).toHaveTextContent(/each arm they had a session in/i);
  });
});
