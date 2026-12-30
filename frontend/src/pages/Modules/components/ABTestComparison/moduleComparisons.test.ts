import { describe, expect, it } from "vitest";
import { MODULE_IDS } from "@/access/AccessContext";
import { formatMinutesDuration, formatNumber, percentageOf } from "@/components/charts/chart-scale";
import { MODULE_COMPARISONS, type Translate } from "./moduleComparisons";
import { buildYourProfileOf, careerExplorerOf, jobReadinessOf, jobsOf } from "./fixtures";

/** Answers with the key, and the name it was given, if any: enough to tell the rows apart. */
const t: Translate = (key, options) => (options?.name ? `${key}:${String(options.name)}` : key);

describe("MODULE_COMPARISONS", () => {
  describe("Build Your Profile", () => {
    const comparison = MODULE_COMPARISONS[MODULE_IDS.BUILD_YOUR_PROFILE];

    it("should compare how far each arm's users got, as shares of those who started", () => {
      // GIVEN an arm's Build Your Profile figures
      const givenBuildYourProfile = buildYourProfileOf(200, 80, 24);
      const { summary } = givenBuildYourProfile;
      const reachedOf = (phaseId: string) =>
        givenBuildYourProfile.phases.find((phase) => phase.id === phaseId)!.reached;

      // WHEN its figures are taken
      const actual = comparison.figures(givenBuildYourProfile);

      // THEN expect the starters, with their share of the arm's exposed users
      expect(actual.started).toEqual({
        value: formatNumber(summary.started_users),
        share: Math.round(summary.started_percentage),
      });
      // AND the users who reached each stage, with their share of the starters
      expect(actual.experiences).toEqual({
        value: formatNumber(reachedOf("experiences")),
        share: percentageOf(reachedOf("experiences"), summary.started_users),
      });
      expect(actual.skills).toEqual({
        value: formatNumber(reachedOf("skills")),
        share: percentageOf(reachedOf("skills"), summary.started_users),
      });
      expect(actual.completed).toEqual({
        value: formatNumber(summary.completed_users),
        share: percentageOf(summary.completed_users, summary.started_users),
      });
      // AND how long completing took
      expect(actual.avgTime).toEqual({ value: formatMinutesDuration(summary.avg_completion_minutes) });
    });

    it("should have a row for each figure", () => {
      // GIVEN an arm's Build Your Profile figures
      const givenFigures = comparison.figures(buildYourProfileOf(200, 80, 24));

      // WHEN the rows are listed
      const actual = comparison.rows(t, []);

      // THEN expect a row for each figure
      expect(actual.map((row) => row.id)).toEqual(Object.keys(givenFigures));
    });
  });

  describe("Job Readiness", () => {
    const comparison = MODULE_COMPARISONS[MODULE_IDS.JOB_READINESS];

    it("should have a row for starting a module, then one per sub-module of the arms that loaded", () => {
      // GIVEN an arm that loaded, with two sub-modules
      const givenJobReadiness = jobReadinessOf(40, 30);

      // WHEN the rows are listed
      const actual = comparison.rows(t, [givenJobReadiness]);

      // THEN expect a row for starting a module, then one per sub-module, named after it
      expect(actual.map((row) => row.label)).toEqual([
        "modules.abTests.rows.startedAModule",
        ...givenJobReadiness.sub_modules.map(
          (subModule) => `modules.abTests.rows.subModuleCompleted:${subModule.name}`
        ),
      ]);
      // AND a figure for each
      expect(Object.keys(comparison.figures(givenJobReadiness))).toEqual(actual.map((row) => row.id));
    });

    it("should compare the share who started a module, and who completed each sub-module of those who started it", () => {
      // GIVEN an arm's Job Readiness figures
      const givenJobReadiness = jobReadinessOf(40, 30);
      const [givenSubModule] = givenJobReadiness.sub_modules;

      // WHEN its figures are taken
      const actual = comparison.figures(givenJobReadiness);

      // THEN expect the share of the arm's exposed users who started a module
      expect(actual.startedAModule).toEqual({ value: `${givenJobReadiness.started_percentage}%` });
      // AND the completions of each sub-module, with their share of those who started it
      expect(actual[`subModule:${givenSubModule.id}`]).toEqual({
        value: formatNumber(givenSubModule.completed),
        share: percentageOf(givenSubModule.completed, givenSubModule.started),
      });
    });

    it("should have only the row for starting a module before any arm loaded", () => {
      // GIVEN no arm loaded yet

      // WHEN the rows are listed
      const actual = comparison.rows(t, []);

      // THEN expect only the row for starting a module
      expect(actual.map((row) => row.id)).toEqual(["startedAModule"]);
    });
  });

  describe("Career Explorer", () => {
    const comparison = MODULE_COMPARISONS[MODULE_IDS.CAREER_EXPLORER];

    it("should compare who started, came back and asked about priority sectors", () => {
      // GIVEN an arm's Career Explorer figures
      const givenCareerExplorer = careerExplorerOf(100, 25);
      const { summary } = givenCareerExplorer;

      // WHEN its figures are taken
      const actual = comparison.figures(givenCareerExplorer);

      // THEN expect each figure, with its share
      expect(actual).toEqual({
        started: { value: formatNumber(summary.started_users), share: summary.started_percentage },
        returned: { value: formatNumber(summary.returned_users), share: summary.returned_percentage },
        prioritySectors: {
          value: formatNumber(summary.priority_sector_users),
          share: percentageOf(summary.priority_sector_users, summary.started_users),
        },
        otherSectors: {
          value: formatNumber(summary.non_priority_sector_users),
          share: percentageOf(summary.non_priority_sector_users, summary.started_users),
        },
      });
      // AND a row for each
      expect(comparison.rows(t, []).map((row) => row.id)).toEqual(Object.keys(actual));
    });
  });

  describe("Jobs", () => {
    const comparison = MODULE_COMPARISONS[MODULE_IDS.JOBS];

    it("should compare who was matched to jobs, and how many listings they opened", () => {
      // GIVEN an arm's Jobs figures
      const givenJobs = jobsOf(80, 2.5);
      const { summary } = givenJobs;

      // WHEN its figures are taken
      const actual = comparison.figures(givenJobs);

      // THEN expect each figure, the matches with their share of the arm's exposed users
      expect(actual).toEqual({
        profilesWithMatches: {
          value: formatNumber(summary.profiles_with_matches),
          share: summary.profiles_with_matches_percentage,
        },
        jobsViewedPerUser: { value: formatNumber(summary.jobs_viewed_per_user) },
      });
      // AND a row for each
      expect(comparison.rows(t, []).map((row) => row.id)).toEqual(Object.keys(actual));
    });
  });
});
