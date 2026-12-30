import type { TranslationKey } from "@/i18n/react-i18next";
import { MODULE_IDS } from "@/access/AccessContext";
import type {
  BuildYourProfileResponse,
  CareerExplorerResponse,
  ConversationPhaseReach,
  JobReadinessResponse,
  JobsResponse,
} from "@/analytics/analytics.types";
import { formatMinutesDuration, formatNumber, percentageOf } from "@/components/charts/chart-scale";
import type { ABTestModuleData, ABTestModuleId } from "@/pages/Modules/hooks/use-ab-test-comparison";
import type { ABTestComparisonRow, Figure } from "./ABTestComparison";

/** The translation function `useTranslation` gives. */
export type Translate = (key: TranslationKey, options?: Record<string, unknown>) => string;

/** What a module compares its arms on: its rows, and an arm's figure in each. */
export interface ModuleComparison<T> {
  /**
   * @param loaded - the figures of the arms that loaded: rows that depend on the module's content (e.g. its
   *   sub-modules) come from them
   */
  rows: (t: Translate, loaded: readonly T[]) => ABTestComparisonRow[];
  /** By row id. */
  figures: (data: T) => Record<string, Figure>;
}

function formatPercentage(percentage: number): string {
  return `${Math.round(percentage)}%`;
}

function countWithShare(count: number, share: number): Figure {
  return { value: formatNumber(count), share: Math.round(share) };
}

function reached(buildYourProfile: BuildYourProfileResponse, phaseId: ConversationPhaseReach["id"]): number {
  return buildYourProfile.phases.find((phase) => phase.id === phaseId)?.reached ?? 0;
}

/** How far each arm's users got in the conversation: drop-off shows as the shares of those who started. */
const BUILD_YOUR_PROFILE: ModuleComparison<BuildYourProfileResponse> = {
  rows: (t) =>
    (["started", "experiences", "skills", "completed", "avgTime"] as const).map((id) => ({
      id,
      label: t(`modules.abTests.rows.${id}`),
    })),
  figures: (buildYourProfile) => {
    const { summary } = buildYourProfile;
    const ofStarted = (count: number) => countWithShare(count, percentageOf(count, summary.started_users));
    return {
      started: countWithShare(summary.started_users, summary.started_percentage),
      experiences: ofStarted(reached(buildYourProfile, "experiences")),
      skills: ofStarted(reached(buildYourProfile, "skills")),
      completed: ofStarted(summary.completed_users),
      avgTime: { value: formatMinutesDuration(summary.avg_completion_minutes) },
    };
  },
};

const subModuleRowId = (subModuleId: string) => `subModule:${subModuleId}`;

/** How many of each arm's users started a module, and how many of those who started each sub-module completed it. */
const JOB_READINESS: ModuleComparison<JobReadinessResponse> = {
  rows: (t, loaded) => {
    // Every arm has the same sub-modules, from Compass's registry: any loaded arm lists them.
    const subModules = loaded.find((jobReadiness) => jobReadiness.sub_modules.length > 0)?.sub_modules ?? [];
    return [
      { id: "startedAModule", label: t("modules.abTests.rows.startedAModule") },
      ...subModules.map((subModule) => ({
        id: subModuleRowId(subModule.id),
        label: t("modules.abTests.rows.subModuleCompleted", { name: subModule.name }),
      })),
    ];
  },
  figures: (jobReadiness) => ({
    startedAModule: { value: formatPercentage(jobReadiness.started_percentage) },
    ...Object.fromEntries(
      jobReadiness.sub_modules.map((subModule) => [
        subModuleRowId(subModule.id),
        countWithShare(subModule.completed, percentageOf(subModule.completed, subModule.started)),
      ])
    ),
  }),
};

/** How many of each arm's users explored careers, came back, and asked about priority sectors. */
const CAREER_EXPLORER: ModuleComparison<CareerExplorerResponse> = {
  rows: (t) =>
    (["started", "returned", "prioritySectors", "otherSectors"] as const).map((id) => ({
      id,
      label: t(`modules.abTests.rows.careerExplorer.${id}`),
    })),
  figures: ({ summary }) => ({
    started: countWithShare(summary.started_users, summary.started_percentage),
    returned: countWithShare(summary.returned_users, summary.returned_percentage),
    prioritySectors: countWithShare(
      summary.priority_sector_users,
      percentageOf(summary.priority_sector_users, summary.started_users)
    ),
    otherSectors: countWithShare(
      summary.non_priority_sector_users,
      percentageOf(summary.non_priority_sector_users, summary.started_users)
    ),
  }),
};

/** How many of each arm's users were matched to jobs, and how many listings they opened. The job feed is the same. */
const JOBS: ModuleComparison<JobsResponse> = {
  rows: (t) =>
    (["profilesWithMatches", "jobsViewedPerUser"] as const).map((id) => ({
      id,
      label: t(`modules.abTests.rows.jobs.${id}`),
    })),
  figures: ({ summary }) => ({
    profilesWithMatches: countWithShare(summary.profiles_with_matches, summary.profiles_with_matches_percentage),
    jobsViewedPerUser: { value: formatNumber(summary.jobs_viewed_per_user) },
  }),
};

export const MODULE_COMPARISONS: { [M in ABTestModuleId]: ModuleComparison<ABTestModuleData[M]> } = {
  [MODULE_IDS.BUILD_YOUR_PROFILE]: BUILD_YOUR_PROFILE,
  [MODULE_IDS.JOB_READINESS]: JOB_READINESS,
  [MODULE_IDS.CAREER_EXPLORER]: CAREER_EXPLORER,
  [MODULE_IDS.JOBS]: JOBS,
};
