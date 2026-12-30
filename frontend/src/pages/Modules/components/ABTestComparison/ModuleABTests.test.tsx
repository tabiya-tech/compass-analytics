import { describe, expect, it, vi } from "vitest";
import { delay, http, HttpResponse, type JsonBodyType } from "msw";
import { render, screen, userEvent, waitFor } from "@/_test_utilities/test-utils";
import { server } from "@/mocks/server";
import { AuthContext } from "@/auth/AuthContext";
import { MODULE_IDS } from "@/access/AccessContext";
import { FiltersProvider, useFilters } from "@/filters/FiltersContext";
import { createInitialFilters, type FiltersState } from "@/filters/filters";
import { formatNumber } from "@/components/charts/chart-scale";
import { MODULES_API_BASE } from "@/pages/Modules/services/ModuleMetrics.service";
import type { ABTestModuleId } from "@/pages/Modules/hooks/use-ab-test-comparison";
import { ModuleABTests } from "./ModuleABTests";
import { DATA_TEST_ID } from "./ABTestComparison";
import {
  buildYourProfileOf,
  careerExplorerOf,
  COMPASS_LITE_AB_TEST,
  jobReadinessOf,
  jobsOf,
  WELCOME_MESSAGE_AB_TEST,
} from "./fixtures";

const GIVEN_FILTERS: FiltersState = createInitialFilters(new Date(2026, 6, 7));

function renderPanel(moduleId: ABTestModuleId, filters: FiltersState = GIVEN_FILTERS) {
  return render(
    <FiltersProvider initialFilters={filters}>
      <ModuleABTests moduleId={moduleId} />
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

/** Answers the module's endpoint with each arm's own figures, and a 400 for any other A/B test. */
function givenFiguresByArm(moduleId: ABTestModuleId, figuresByArm: Record<string, JsonBodyType>) {
  server.use(
    http.get(`${MODULES_API_BASE}/${moduleId}`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (params.get("ab_test_key") !== WELCOME_MESSAGE_AB_TEST.ab_test_key) {
        return new HttpResponse(null, { status: 400 });
      }
      return HttpResponse.json(figuresByArm[params.get("arm")!]);
    })
  );
}

async function findRow(rowId: string): Promise<HTMLElement> {
  return (await screen.findAllByTestId(DATA_TEST_ID.ROW)).find((row) => row.dataset.row === rowId)!;
}

function rowOf(rowId: string): HTMLElement | undefined {
  return screen.queryAllByTestId(DATA_TEST_ID.ROW).find((row) => row.dataset.row === rowId);
}

/** Drills down to an institution, as the filter bar does. */
function DrillDownButton({ institutionId }: Readonly<{ institutionId: string }>) {
  const { patchFilters } = useFilters();
  return <button onClick={() => patchFilters({ institutionDrillDownId: institutionId })}>Drill down</button>;
}

describe("ModuleABTests", () => {
  it("should show nothing when no A/B test ran in scope", async () => {
    // GIVEN no A/B tests
    const requests: URLSearchParams[] = [];
    givenABTests([], requests);

    // WHEN the panel is rendered
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE);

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
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE);

    // THEN expect nothing to be shown, rather than an error on a screen about something else
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByTestId(DATA_TEST_ID.PANEL)).not.toBeInTheDocument();
  });

  it("should compare the arms of the first A/B test, each with its own Build Your Profile figures", async () => {
    // GIVEN an A/B test with two arms
    givenABTests([WELCOME_MESSAGE_AB_TEST]);
    // AND each arm's own Build Your Profile figures
    const givenCompletedByArm: Record<string, number> = { CONTROL: 80, FRIENDLY_GREETING: 110 };
    givenFiguresByArm(MODULE_IDS.BUILD_YOUR_PROFILE, {
      CONTROL: buildYourProfileOf(200, givenCompletedByArm.CONTROL, 20),
      FRIENDLY_GREETING: buildYourProfileOf(200, givenCompletedByArm.FRIENDLY_GREETING, 20),
    });

    // WHEN the panel is rendered
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE);

    // THEN expect a column per arm
    expect(await screen.findAllByTestId(DATA_TEST_ID.ARM_HEADER)).toHaveLength(WELCOME_MESSAGE_AB_TEST.arms.length);
    // AND each arm's own completions, asked for by its A/B test and arm
    const completedRow = await findRow("completed");
    await waitFor(() =>
      WELCOME_MESSAGE_AB_TEST.arms.forEach(({ arm }) =>
        expect(completedRow).toHaveTextContent(formatNumber(givenCompletedByArm[arm]))
      )
    );
  });

  it.each([
    {
      moduleId: MODULE_IDS.JOB_READINESS,
      rowId: "subModule:cv-development",
      figuresByArm: { CONTROL: jobReadinessOf(40, 31), FRIENDLY_GREETING: jobReadinessOf(45, 47) },
      expectedByArm: { CONTROL: formatNumber(31), FRIENDLY_GREETING: formatNumber(47) },
    },
    {
      moduleId: MODULE_IDS.CAREER_EXPLORER,
      rowId: "returned",
      figuresByArm: { CONTROL: careerExplorerOf(100, 23), FRIENDLY_GREETING: careerExplorerOf(100, 37) },
      expectedByArm: { CONTROL: formatNumber(23), FRIENDLY_GREETING: formatNumber(37) },
    },
    {
      moduleId: MODULE_IDS.JOBS,
      rowId: "jobsViewedPerUser",
      figuresByArm: { CONTROL: jobsOf(80, 1.5), FRIENDLY_GREETING: jobsOf(80, 3.5) },
      expectedByArm: { CONTROL: formatNumber(1.5), FRIENDLY_GREETING: formatNumber(3.5) },
    },
  ])(
    "should compare the arms on $moduleId, each with its own figures",
    async ({ moduleId, rowId, figuresByArm, expectedByArm }) => {
      // GIVEN a user-based A/B test with two arms
      givenABTests([WELCOME_MESSAGE_AB_TEST]);
      // AND each arm's own figures in the module
      givenFiguresByArm(moduleId, figuresByArm);

      // WHEN the module's panel is rendered
      renderPanel(moduleId);

      // THEN expect each arm's own figure, asked for by its A/B test and arm (a row can appear only once they load)
      await waitFor(() => {
        const row = rowOf(rowId);
        Object.values(expectedByArm).forEach((expected) => expect(row).toHaveTextContent(expected));
      });
    }
  );

  it("should offer a session-based A/B test on Build Your Profile only, the module with conversation sessions", async () => {
    // GIVEN only a session-based A/B test
    const requests: URLSearchParams[] = [];
    givenABTests([COMPASS_LITE_AB_TEST], requests);

    // WHEN the Jobs panel is rendered
    const { unmount } = renderPanel(MODULE_IDS.JOBS);

    // THEN expect nothing to be shown, once the A/B tests were asked for
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(screen.queryByTestId(DATA_TEST_ID.PANEL)).not.toBeInTheDocument();
    unmount();

    // WHEN the Build Your Profile panel is rendered
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE);

    // THEN expect the A/B test to be compared there
    expect(await screen.findByTestId(DATA_TEST_ID.PANEL)).toBeInTheDocument();
  });

  it("should show an arm as unavailable when its figures could not be loaded", async () => {
    // GIVEN an A/B test whose arms' figures cannot be loaded
    givenABTests([WELCOME_MESSAGE_AB_TEST]);
    server.use(http.get(`${MODULES_API_BASE}/build-your-profile`, () => new HttpResponse(null, { status: 500 })));

    // WHEN the panel is rendered
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE);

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
          <ModuleABTests moduleId={MODULE_IDS.BUILD_YOUR_PROFILE} />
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
    renderPanel(MODULE_IDS.BUILD_YOUR_PROFILE, { ...GIVEN_FILTERS, institutionDrillDownId: givenInstitutionId });

    // THEN expect the A/B tests to have been asked for that institution
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].get("institution_id")).toBe(givenInstitutionId);
  });

  it("should wait for the institution's own A/B tests before loading its arms' figures", async () => {
    // GIVEN an institution where fewer users were exposed to each arm than overall
    const givenInstitutionId = "inst-1";
    const givenExposedUsers = 17;
    const givenInstitutionABTest = {
      ...WELCOME_MESSAGE_AB_TEST,
      arms: WELCOME_MESSAGE_AB_TEST.arms.map(({ arm }) => ({ arm, exposed_users: givenExposedUsers })),
    };
    // AND a record of what is asked for the institution, whose A/B tests take a while to be listed
    const institutionEvents: string[] = [];
    server.use(
      http.get("/api/ab-tests", async ({ request }) => {
        if (new URL(request.url).searchParams.get("institution_id") !== givenInstitutionId) {
          return HttpResponse.json({ ab_tests: [WELCOME_MESSAGE_AB_TEST], degraded: false });
        }
        await delay(50);
        institutionEvents.push("A/B tests listed");
        return HttpResponse.json({ ab_tests: [givenInstitutionABTest], degraded: false });
      }),
      http.get(`${MODULES_API_BASE}/build-your-profile`, ({ request }) => {
        if (new URL(request.url).searchParams.get("institution_id") === givenInstitutionId) {
          institutionEvents.push("figures asked for");
        }
        return HttpResponse.json(buildYourProfileOf(10, 5, 20));
      })
    );
    // AND the panel shown for every institution
    render(
      <FiltersProvider initialFilters={GIVEN_FILTERS}>
        <DrillDownButton institutionId={givenInstitutionId} />
        <ModuleABTests moduleId={MODULE_IDS.BUILD_YOUR_PROFILE} />
      </FiltersProvider>
    );
    await screen.findAllByTestId(DATA_TEST_ID.ARM_HEADER);

    // WHEN the user drills down to the institution
    await userEvent.click(screen.getByRole("button", { name: "Drill down" }));

    // THEN expect the exposed users of the institution
    await waitFor(() => expect(rowOf("exposed")).toHaveTextContent(formatNumber(givenExposedUsers)));
    // AND each arm's figures to have been asked for only once its A/B tests were listed
    expect(institutionEvents).toEqual([
      "A/B tests listed",
      ...givenInstitutionABTest.arms.map(() => "figures asked for"),
    ]);
  });
});
