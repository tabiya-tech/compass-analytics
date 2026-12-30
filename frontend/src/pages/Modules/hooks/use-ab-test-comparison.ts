import { useEffect, useState } from "react";
import * as Sentry from "@sentry/react";
import { useAuth } from "@/auth/AuthContext";
import { useFilters } from "@/filters/FiltersContext";
import { createFixedModulesDateRange, deriveGranularity } from "@/filters/filters";
import { AnalyticsService } from "@/analytics/Analytics.service";
import type { ABTest, BuildYourProfileResponse } from "@/analytics/analytics.types";

/** One arm of an A/B test, with its Build Your Profile figures. */
export interface ABTestArmComparison {
  arm: string;
  exposedUsers: number;
  /** Counted from each user's first exposure to the arm. Null when they could not be loaded. */
  buildYourProfile: BuildYourProfileResponse | null;
}

export type ABTestComparisonState =
  | { status: "loading" }
  /** No A/B test to compare: none ran in scope, or they could not be listed. */
  | { status: "none" }
  | {
      status: "success";
      abTests: readonly ABTest[];
      selectedABTest: ABTest;
      arms: readonly ABTestArmComparison[];
      /** The arms' figures are (re)loading — the previous ones, if any, stay on screen. */
      isLoading: boolean;
    };

export interface ABTestComparisonResult {
  state: ABTestComparisonState;
  selectABTest: (abTestKey: string) => void;
}

/** The A/B tests listed for an institution (undefined for every institution in scope). */
type ListingState = { institutionId: string | undefined; abTests: readonly ABTest[] } | "loading" | "none";

type ArmsState = { abTestKey: string; arms: readonly ABTestArmComparison[] } | null;

/**
 * Lists the A/B tests users in scope were exposed to (GET /api/ab-tests), and loads Build Your Profile for each arm of
 * the selected one (the first, until another is picked), filtered like the rest of the Modules screen.
 */
export function useABTestComparison(): ABTestComparisonResult {
  const { getIdToken } = useAuth();
  const { filters } = useFilters();
  const institutionId = filters.institutionDrillDownId ?? undefined;
  const [listing, setListing] = useState<ListingState>("loading");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [armsState, setArmsState] = useState<ArmsState>(null);
  const [areArmsLoading, setAreArmsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getIdToken();
        const response = await AnalyticsService.getInstance().getABTests({ institution_id: institutionId }, token);
        if (!cancelled)
          setListing(response.ab_tests.length > 0 ? { institutionId, abTests: response.ab_tests } : "none");
      } catch (error) {
        Sentry.captureException(error);
        if (!cancelled) setListing("none");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, institutionId]);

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
    const loadArms = async (): Promise<readonly ABTestArmComparison[]> => {
      const token = await getIdToken();
      // The same window and filters as the Build Your Profile figures above it.
      const dateRange = createFixedModulesDateRange();
      return Promise.all(
        selectedABTest.arms.map(async ({ arm, exposed_users }): Promise<ABTestArmComparison> => {
          try {
            const buildYourProfile = await AnalyticsService.getInstance().getBuildYourProfile(
              {
                start_date: dateRange.start,
                end_date: dateRange.end,
                granularity: deriveGranularity(dateRange),
                audience_segment: filters.audienceSegment ?? undefined,
                login_method: filters.loginMethod ?? undefined,
                institution_id: institutionId,
                ab_test_key: selectedABTest.ab_test_key,
                arm,
              },
              token
            );
            // A degraded response is zeros standing in for a failure: never shown as the arm's figures.
            return {
              arm,
              exposedUsers: exposed_users,
              buildYourProfile: buildYourProfile.degraded ? null : buildYourProfile,
            };
          } catch (error) {
            Sentry.captureException(error);
            return { arm, exposedUsers: exposed_users, buildYourProfile: null };
          }
        })
      );
    };

    (async () => {
      let arms: readonly ABTestArmComparison[];
      try {
        arms = await loadArms();
      } catch (error) {
        // Without a token, no arm's figures can be loaded: show them all unavailable rather than loading forever.
        Sentry.captureException(error);
        arms = selectedABTest.arms.map(({ arm, exposed_users }) => ({
          arm,
          exposedUsers: exposed_users,
          buildYourProfile: null,
        }));
      }
      if (!cancelled) {
        setArmsState({ abTestKey: selectedABTest.ab_test_key, arms });
        setAreArmsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken, selectedABTest, isListingStale, institutionId, filters.audienceSegment, filters.loginMethod]);

  let state: ABTestComparisonState;
  if (listing === "loading") {
    state = { status: "loading" };
  } else if (listing === "none" || !selectedABTest) {
    state = { status: "none" };
  } else {
    // Until the selected A/B test's arms load, show them without figures rather than another test's.
    const arms =
      armsState?.abTestKey === selectedABTest.ab_test_key
        ? armsState.arms
        : selectedABTest.arms.map(({ arm, exposed_users }) => ({
            arm,
            exposedUsers: exposed_users,
            buildYourProfile: null,
          }));
    state = { status: "success", abTests, selectedABTest, arms, isLoading: areArmsLoading || isListingStale };
  }

  return { state, selectABTest: setSelectedKey };
}
