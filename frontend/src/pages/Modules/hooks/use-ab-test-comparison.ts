import { useEffect, useState } from "react";
import * as Sentry from "@sentry/react";
import { useAuth } from "@/auth/AuthContext";
import { useFilters } from "@/filters/FiltersContext";
import { createFixedModulesDateRange, deriveGranularity, type FiltersState } from "@/filters/filters";
import { AnalyticsService } from "@/analytics/Analytics.service";
import { MODULE_IDS } from "@/access/AccessContext";
import type {
  ABTest,
  BuildYourProfileResponse,
  CareerExplorerResponse,
  JobReadinessResponse,
  JobsResponse,
} from "@/analytics/analytics.types";

/** Each module whose figures can be limited to an arm of an A/B test, and its figures. */
export interface ABTestModuleData {
  [MODULE_IDS.BUILD_YOUR_PROFILE]: BuildYourProfileResponse;
  [MODULE_IDS.JOB_READINESS]: JobReadinessResponse;
  [MODULE_IDS.CAREER_EXPLORER]: CareerExplorerResponse;
  [MODULE_IDS.JOBS]: JobsResponse;
}

export type ABTestModuleId = keyof ABTestModuleData;

/**
 * Only Build Your Profile has conversation sessions: the other modules can only be split by user, so Compass refuses
 * session-based A/B tests on them.
 */
const SESSION_BASED_AB_TEST_MODULES: ReadonlySet<ABTestModuleId> = new Set([MODULE_IDS.BUILD_YOUR_PROFILE]);

/** Whether the module can compare the arms of the A/B test. */
export function canCompareOn(moduleId: ABTestModuleId, abTest: ABTest): boolean {
  return abTest.unit === "user" || SESSION_BASED_AB_TEST_MODULES.has(moduleId);
}

/** One arm of an A/B test, with the module's figures. */
export interface ABTestArmComparison<T> {
  arm: string;
  exposedUsers: number;
  /** Counted from each user's first exposure to the arm. Null when they could not be loaded. */
  data: T | null;
}

export type ABTestComparisonState<T> =
  | { status: "loading" }
  /** No A/B test to compare: none ran in scope that the module can compare, or they could not be listed. */
  | { status: "none" }
  | {
      status: "success";
      abTests: readonly ABTest[];
      selectedABTest: ABTest;
      arms: readonly ABTestArmComparison<T>[];
      /** The arms' figures are (re)loading — the previous ones, if any, stay on screen. */
      isLoading: boolean;
    };

export interface ABTestComparisonResult<T> {
  state: ABTestComparisonState<T>;
  selectABTest: (abTestKey: string) => void;
}

/** The module's figures for one arm, asked for with the same window and filters as the module's own figures. */
async function fetchArm<M extends ABTestModuleId>(
  moduleId: M,
  filters: FiltersState,
  abTestArm: { ab_test_key: string; arm: string },
  token: string
): Promise<ABTestModuleData[M]> {
  const service = AnalyticsService.getInstance();
  const institution_id = filters.institutionDrillDownId ?? undefined;
  const audience = {
    audience_segment: filters.audienceSegment ?? undefined,
    login_method: filters.loginMethod ?? undefined,
  };
  const fixedRange = createFixedModulesDateRange();
  const fixedWindow = {
    start_date: fixedRange.start,
    end_date: fixedRange.end,
    granularity: deriveGranularity(fixedRange),
  };

  switch (moduleId) {
    case MODULE_IDS.BUILD_YOUR_PROFILE:
      return (await service.getBuildYourProfile(
        { ...fixedWindow, ...audience, institution_id, ...abTestArm },
        token
      )) as ABTestModuleData[M];
    case MODULE_IDS.JOB_READINESS:
      return (await service.getJobReadiness(
        {
          start_date: filters.dateRange.start,
          end_date: filters.dateRange.end,
          granularity: filters.granularity,
          ...audience,
          institution_id,
          ...abTestArm,
        },
        token
      )) as ABTestModuleData[M];
    case MODULE_IDS.CAREER_EXPLORER:
      return (await service.getCareerExplorer(
        { ...fixedWindow, ...audience, institution_id, ...abTestArm },
        token
      )) as ABTestModuleData[M];
    default:
      return (await service.getJobs({ ...fixedWindow, institution_id, ...abTestArm }, token)) as ABTestModuleData[M];
  }
}

/** The A/B tests listed for an institution (undefined for every institution in scope). */
type ListingState = { institutionId: string | undefined; abTests: readonly ABTest[] } | "loading" | "none";

type ArmsState<T> = { abTestKey: string; arms: readonly ABTestArmComparison<T>[] } | null;

/**
 * Lists the A/B tests users in scope were exposed to (GET /api/ab-tests) that the module can compare, and loads the
 * module's figures for each arm of the selected one (the first, until another is picked), filtered like the module's own.
 */
export function useABTestComparison<M extends ABTestModuleId>(
  moduleId: M
): ABTestComparisonResult<ABTestModuleData[M]> {
  type T = ABTestModuleData[M];
  const { getIdToken } = useAuth();
  const { filters } = useFilters();
  const institutionId = filters.institutionDrillDownId ?? undefined;
  const [listing, setListing] = useState<ListingState>("loading");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [armsState, setArmsState] = useState<ArmsState<T>>(null);
  const [areArmsLoading, setAreArmsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getIdToken();
        const response = await AnalyticsService.getInstance().getABTests({ institution_id: institutionId }, token);
        const comparable = response.ab_tests.filter((abTest) => canCompareOn(moduleId, abTest));
        if (!cancelled) setListing(comparable.length > 0 ? { institutionId, abTests: comparable } : "none");
      } catch (error) {
        Sentry.captureException(error);
        if (!cancelled) setListing("none");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, institutionId, moduleId]);

  const abTests = typeof listing === "string" ? [] : listing.abTests;
  const selectedABTest = abTests.find((abTest) => abTest.ab_test_key === selectedKey) ?? abTests[0];
  // After the institution changes, the previous one's listing stays on screen until the new one is in.
  const isListingStale = typeof listing !== "string" && listing.institutionId !== institutionId;

  useEffect(() => {
    // The listing holds each arm's exposed users: another institution's would be shown beside this one's figures.
    if (!selectedABTest || isListingStale) return;
    let cancelled = false;
    setAreArmsLoading(true);

    // Each arm's figures, or null for an arm whose figures could not be loaded.
    const loadArms = async (): Promise<readonly ABTestArmComparison<T>[]> => {
      const token = await getIdToken();
      return Promise.all(
        selectedABTest.arms.map(async ({ arm, exposed_users }): Promise<ABTestArmComparison<T>> => {
          try {
            const data = await fetchArm(moduleId, filters, { ab_test_key: selectedABTest.ab_test_key, arm }, token);
            // A degraded response is zeros standing in for a failure: never shown as the arm's figures.
            return { arm, exposedUsers: exposed_users, data: data.degraded ? null : data };
          } catch (error) {
            Sentry.captureException(error);
            return { arm, exposedUsers: exposed_users, data: null };
          }
        })
      );
    };

    (async () => {
      let arms: readonly ABTestArmComparison<T>[];
      try {
        arms = await loadArms();
      } catch (error) {
        // Without a token, no arm's figures can be loaded: show them all unavailable rather than loading forever.
        Sentry.captureException(error);
        arms = selectedABTest.arms.map(({ arm, exposed_users }) => ({ arm, exposedUsers: exposed_users, data: null }));
      }
      if (!cancelled) {
        setArmsState({ abTestKey: selectedABTest.ab_test_key, arms });
        setAreArmsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken, selectedABTest, isListingStale, moduleId, filters]);

  let state: ABTestComparisonState<T>;
  if (listing === "loading") {
    state = { status: "loading" };
  } else if (listing === "none" || !selectedABTest) {
    state = { status: "none" };
  } else {
    // Until the selected A/B test's arms load, show them without figures rather than another test's.
    const arms =
      armsState?.abTestKey === selectedABTest.ab_test_key
        ? armsState.arms
        : selectedABTest.arms.map(({ arm, exposed_users }) => ({ arm, exposedUsers: exposed_users, data: null }));
    state = { status: "success", abTests, selectedABTest, arms, isLoading: areArmsLoading || isListingStale };
  }

  return { state, selectABTest: setSelectedKey };
}
