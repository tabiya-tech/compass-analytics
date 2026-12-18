import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { render, screen, waitFor } from "@/_test_utilities/test-utils";
import { server } from "@/mocks/server";
import { AuthContext } from "@/auth/AuthContext";
import { FiltersProvider } from "@/filters/FiltersContext";
import { createInitialFilters, type FiltersState } from "@/filters/filters";
import { formatNumber } from "@/components/charts/chart-scale";
import { MODULES_API_BASE } from "@/pages/Modules/services/ModuleMetrics.service";
import { BuildYourProfileABTests } from "./BuildYourProfileABTests";
import { DATA_TEST_ID } from "./ABTestComparison";
import { buildYourProfileOf, WELCOME_MESSAGE_AB_TEST } from "./fixtures";

const GIVEN_FILTERS: FiltersState = createInitialFilters(new Date(2026, 6, 7));

function renderPanel(filters: FiltersState = GIVEN_FILTERS) {
  return render(
    <FiltersProvider initialFilters={filters}>
      <BuildYourProfileABTests />
    </FiltersProvider>
  );
}

/** Answers GET /api/ab-tests with the given A/B tests, recording the query it was asked with. */
function givenABTests(abTests: unknown[], requests: URLSearchParams[] = []) {
  server.use(
    http.get("/api/ab-tests", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({ ab_tests: abTests, degraded: false });
    })
  );
}

describe("BuildYourProfileABTests", () => {
  it("should show nothing when no A/B test ran in scope", async () => {
    // GIVEN no A/B tests
    const requests: URLSearchParams[] = [];
    givenABTests([], requests);

    // WHEN the panel is rendered
    renderPanel();

    // THEN expect nothing to be shown, once the A/B tests were asked for
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(screen.queryByTestId(DATA_TEST_ID.PANEL)).not.toBeInTheDocument();
  });

  it("should show nothing when the A/B tests cannot be listed", async () => {
    // GIVEN the A/B tests cannot be listed
    let asked = false;
    server.use(
      http.get("/api/ab-tests", () => {
        asked = true;
        return new HttpResponse(null, { status: 500 });
      })
    );

    // WHEN the panel is rendered
    renderPanel();

    // THEN expect nothing to be shown, rather than an error on a screen about something else
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByTestId(DATA_TEST_ID.PANEL)).not.toBeInTheDocument();
  });

  it("should compare the arms of the first A/B test, each with its own Build Your Profile figures", async () => {
    // GIVEN an A/B test with two arms
    givenABTests([WELCOME_MESSAGE_AB_TEST]);
    // AND each arm's own Build Your Profile figures
    const givenCompletedByArm: Record<string, number> = { CONTROL: 80, FRIENDLY_GREETING: 110 };
    server.use(
      http.get(`${MODULES_API_BASE}/build-your-profile`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("ab_test_key") !== WELCOME_MESSAGE_AB_TEST.ab_test_key) {
          return new HttpResponse(null, { status: 400 });
        }
        return HttpResponse.json(buildYourProfileOf(200, givenCompletedByArm[params.get("arm")!], 20));
      })
    );

    // WHEN the panel is rendered
    renderPanel();

    // THEN expect a column per arm
    expect(await screen.findAllByTestId(DATA_TEST_ID.ARM_HEADER)).toHaveLength(WELCOME_MESSAGE_AB_TEST.arms.length);
    // AND each arm's own completions, asked for by its A/B test and arm
    const completedRow = (await screen.findAllByTestId(DATA_TEST_ID.ROW)).find(
      (row) => row.dataset.row === "completed"
    )!;
    await waitFor(() =>
      WELCOME_MESSAGE_AB_TEST.arms.forEach(({ arm }) =>
        expect(completedRow).toHaveTextContent(formatNumber(givenCompletedByArm[arm]))
      )
    );
  });

  it("should show an arm as unavailable when its figures could not be loaded", async () => {
    // GIVEN an A/B test whose arms' figures cannot be loaded
    givenABTests([WELCOME_MESSAGE_AB_TEST]);
    server.use(http.get(`${MODULES_API_BASE}/build-your-profile`, () => new HttpResponse(null, { status: 500 })));

    // WHEN the panel is rendered
    renderPanel();

    // THEN expect the arms to be shown, with their figures marked unavailable
    expect(await screen.findAllByTestId(DATA_TEST_ID.ARM_HEADER)).toHaveLength(WELCOME_MESSAGE_AB_TEST.arms.length);
    expect((await screen.findAllByTestId(DATA_TEST_ID.UNAVAILABLE)).length).toBeGreaterThan(0);
  });

  it("should show the arms as unavailable, rather than loading forever, when no token can be had for their figures", async () => {
    // GIVEN an A/B test with two arms
    givenABTests([WELCOME_MESSAGE_AB_TEST]);
    // AND a token for listing the A/B tests, but none afterwards
    const givenGetIdToken = vi
      .fn()
      .mockResolvedValueOnce("some-id-token")
      .mockRejectedValue(new Error("Not signed in"));

    // WHEN the panel is rendered
    render(
      <AuthContext.Provider value={{ user: null, loading: false, getIdToken: givenGetIdToken }}>
        <FiltersProvider initialFilters={GIVEN_FILTERS}>
          <BuildYourProfileABTests />
        </FiltersProvider>
      </AuthContext.Provider>
    );

    // THEN expect the arms to be shown with their figures marked unavailable
    expect(await screen.findAllByTestId(DATA_TEST_ID.ARM_HEADER)).toHaveLength(WELCOME_MESSAGE_AB_TEST.arms.length);
    expect((await screen.findAllByTestId(DATA_TEST_ID.UNAVAILABLE)).length).toBeGreaterThan(0);
    // AND no placeholder left loading
    expect(screen.queryByTestId(DATA_TEST_ID.LOADING)).not.toBeInTheDocument();
  });

  it("should list only the A/B tests of the institution drilled down to", async () => {
    // GIVEN a drill-down to one institution
    const givenInstitutionId = "inst-1";
    const requests: URLSearchParams[] = [];
    givenABTests([], requests);

    // WHEN the panel is rendered
    renderPanel({ ...GIVEN_FILTERS, institutionDrillDownId: givenInstitutionId });

    // THEN expect the A/B tests to have been asked for that institution
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].get("institution_id")).toBe(givenInstitutionId);
  });
});
