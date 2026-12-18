import type {
  ABTest,
  BuildYourProfileResponse,
  CareerExplorerResponse,
  JobReadinessResponse,
  JobsResponse,
} from "@/analytics/analytics.types";
import type { ABTestComparisonArm, ABTestComparisonRow } from "./ABTestComparison";

/** Build Your Profile figures for one arm, with a funnel that narrows from `started` to `completed`. */
export function buildYourProfileOf(started: number, completed: number, avgMinutes: number): BuildYourProfileResponse {
  return {
    summary: {
      started_users: started,
      started_percentage: 80,
      completed_users: completed,
      avg_completion_minutes: avgMinutes,
    },
    series: [],
    phases: [
      { id: "intro", reached: started },
      { id: "experiences", reached: Math.round((started + completed) / 2) },
      { id: "skills", reached: completed + 1 },
      { id: "completed", reached: completed },
    ],
    degraded: false,
  };
}

/** Job Readiness figures for one arm, with two sub-modules. */
export function jobReadinessOf(startedPercentage: number, cvCompleted: number): JobReadinessResponse {
  return {
    started_percentage: startedPercentage,
    sub_modules: [
      { id: "cv-development", name: "CV Development", started: 100, completed: cvCompleted },
      { id: "interview-preparation", name: "Interview Preparation", started: 50, completed: 20 },
    ],
    degraded: false,
  };
}

/** Career Explorer figures for one arm. */
export function careerExplorerOf(started: number, returned: number): CareerExplorerResponse {
  return {
    summary: {
      total_registered_students: 250,
      started_users: started,
      started_percentage: 40,
      returned_users: returned,
      returned_percentage: 25,
      priority_sector_users: 30,
      non_priority_sector_users: 70,
    },
    top_sectors: [],
    degraded: false,
  };
}

/** Jobs figures for one arm. */
export function jobsOf(profilesWithMatches: number, jobsViewedPerUser: number): JobsResponse {
  return {
    summary: {
      jobs_sourced: 1200,
      profiles_with_matches: profilesWithMatches,
      profiles_with_matches_percentage: 30,
      jobs_viewed_per_user: jobsViewedPerUser,
    },
    degraded: false,
  };
}

export const WELCOME_MESSAGE_AB_TEST: ABTest = {
  ab_test_key: "welcome_message",
  bucket_version: 0,
  unit: "user",
  arms: [
    { arm: "CONTROL", exposed_users: 250 },
    { arm: "FRIENDLY_GREETING", exposed_users: 240 },
  ],
};

export const COMPASS_LITE_AB_TEST: ABTest = {
  ab_test_key: "compass_lite",
  bucket_version: 1,
  unit: "session",
  arms: [
    { arm: "CLASSIC", exposed_users: 400 },
    { arm: "LITE", exposed_users: 410 },
  ],
};

/** Rows to compare the arms on, after the exposed users. */
export const GIVEN_ROWS: readonly ABTestComparisonRow[] = [
  { id: "started", label: "Started · % of exposed" },
  { id: "completed", label: "Completed · % of started" },
  { id: "avgTime", label: "Avg time to complete" },
];

/** The arms of WELCOME_MESSAGE_AB_TEST, with a figure in each of GIVEN_ROWS. */
export const WELCOME_MESSAGE_ARMS: readonly ABTestComparisonArm[] = [
  {
    arm: "CONTROL",
    exposedUsers: 250,
    figures: {
      started: { value: "200", share: 80 },
      completed: { value: "80", share: 40 },
      avgTime: { value: "24.0m" },
    },
  },
  {
    arm: "FRIENDLY_GREETING",
    exposedUsers: 240,
    figures: {
      started: { value: "200", share: 83 },
      completed: { value: "110", share: 55 },
      avgTime: { value: "21.5m" },
    },
  },
];
