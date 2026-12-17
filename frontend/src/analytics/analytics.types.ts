import type { AnalyticsGranularity, ReachAudienceSegment, ReachLoginMethod } from "@/api-types";

export type Granularity = AnalyticsGranularity;
export type AudienceSegment = ReachAudienceSegment;
export type LoginMethod = ReachLoginMethod;

export type {
  AnalyticsParams,
  DemographicsParams,
  ModuleAnalyticsParams,
  ABTestsParams,
  ABTestArm,
  ABTest,
  ABTestsResponse,
  ReachSummary,
  TimeSeriesPoint,
  ReachResponse,
  BuildYourProfileSummary,
  BuildYourProfileSeriesPoint,
  ConversationPhaseReach,
  BuildYourProfileResponse,
  DemographicItem,
  DemographicChartType,
  DemographicChart,
  DemographicsResponse,
  SubModuleProgress,
  JobReadinessResponse,
  JobsSummary,
  JobsResponse,
  CareerExplorerSector,
  CareerExplorerSummary,
  CareerExplorerResponse,
} from "@/api-types";
