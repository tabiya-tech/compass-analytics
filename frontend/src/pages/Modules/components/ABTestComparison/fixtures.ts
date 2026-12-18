import type { ABTest, BuildYourProfileResponse } from "@/analytics/analytics.types";
import type { ABTestArmComparison } from "@/pages/Modules/hooks/use-ab-test-comparison";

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

export const WELCOME_MESSAGE_ARMS: readonly ABTestArmComparison[] = [
  { arm: "CONTROL", exposedUsers: 250, buildYourProfile: buildYourProfileOf(200, 80, 24) },
  { arm: "FRIENDLY_GREETING", exposedUsers: 240, buildYourProfile: buildYourProfileOf(200, 110, 21.5) },
];
