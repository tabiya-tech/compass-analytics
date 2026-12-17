import { useTranslation } from "react-i18next";
import type { ABTest, BuildYourProfileResponse, ConversationPhaseReach } from "@/analytics/analytics.types";
import { formatMinutesDuration, formatNumber, percentageOf } from "@/components/charts/chart-scale";
import { Panel } from "@/components/shared/Panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ABTestArmComparison } from "@/pages/Modules/hooks/use-ab-test-comparison";

const uniqueId = "c3f1a8d2-5b47-4e96-8a0c-2d7e91b4f650";

export const DATA_TEST_ID = {
  PANEL: `ab-test-comparison-panel-${uniqueId}`,
  AB_TEST_SELECT: `ab-test-comparison-ab-test-select-${uniqueId}`,
  ARM_HEADER: `ab-test-comparison-arm-header-${uniqueId}`,
  ROW: `ab-test-comparison-row-${uniqueId}`,
  UNAVAILABLE: `ab-test-comparison-unavailable-${uniqueId}`,
  LOADING: `ab-test-comparison-loading-${uniqueId}`,
};

export interface ABTestComparisonProps {
  abTests: readonly ABTest[];
  selectedABTest: ABTest;
  onSelectABTest: (abTestKey: string) => void;
  arms: readonly ABTestArmComparison[];
  isLoading?: boolean;
}

type RowId = "exposed" | "started" | "experiences" | "skills" | "completed" | "avgTime";

/** One row of the comparison: an arm's figure, and its share of the row's base, if it has one. */
interface Figure {
  value: string;
  share?: number;
}

function reached(buildYourProfile: BuildYourProfileResponse, phaseId: ConversationPhaseReach["id"]): number {
  return buildYourProfile.phases.find((phase) => phase.id === phaseId)?.reached ?? 0;
}

/** Drop-off shows as the shares of those who started that reached each later stage. */
function figureOf(rowId: Exclude<RowId, "exposed">, buildYourProfile: BuildYourProfileResponse): Figure {
  const { summary } = buildYourProfile;
  switch (rowId) {
    case "started":
      return { value: formatNumber(summary.started_users), share: Math.round(summary.started_percentage) };
    case "experiences":
    case "skills":
    case "completed": {
      const count = rowId === "completed" ? summary.completed_users : reached(buildYourProfile, rowId);
      return { value: formatNumber(count), share: percentageOf(count, summary.started_users) };
    }
    case "avgTime":
      return { value: formatMinutesDuration(summary.avg_completion_minutes) };
  }
}

const ROWS: readonly RowId[] = ["exposed", "started", "experiences", "skills", "completed", "avgTime"];

/**
 * Build Your Profile, arm by arm, for one A/B test: how many users each arm reached, and how far they got. Each arm
 * counts only its exposed users, from their first exposure, so the arms compare like for like.
 */
export function ABTestComparison({
  abTests,
  selectedABTest,
  onSelectABTest,
  arms,
  isLoading = false,
}: Readonly<ABTestComparisonProps>) {
  const { t } = useTranslation();
  // Dims figures being refreshed, like ModuleBody. A first load has none to dim: its placeholders say it's loading,
  // and the panel keeps full contrast.
  const isRefreshing = isLoading && arms.some((arm) => arm.buildYourProfile !== null);

  const cell = (rowId: RowId, arm: ABTestArmComparison) => {
    if (rowId === "exposed") return <span>{formatNumber(arm.exposedUsers)}</span>;
    if (!arm.buildYourProfile) {
      return isLoading ? (
        <Skeleton data-testid={DATA_TEST_ID.LOADING} className="ml-auto h-4 w-12" />
      ) : (
        <span data-testid={DATA_TEST_ID.UNAVAILABLE} className="text-muted-foreground">
          {t("modules.abTests.unavailable")}
        </span>
      );
    }
    const figure = figureOf(rowId, arm.buildYourProfile);
    return (
      <span>
        {figure.value}
        {figure.share !== undefined && (
          <span className="ml-1.5 text-muted-foreground">{t("modules.abTests.share", { share: figure.share })}</span>
        )}
      </span>
    );
  };

  return (
    <Panel
      testId={DATA_TEST_ID.PANEL}
      title={t("modules.abTests.title")}
      description={t("modules.abTests.description")}
      footnote={selectedABTest.unit === "session" ? t("modules.abTests.sessionFootnote") : undefined}
      isLoading={isRefreshing}
      action={
        <Select value={selectedABTest.ab_test_key} onValueChange={onSelectABTest} disabled={abTests.length < 2}>
          <SelectTrigger
            data-testid={DATA_TEST_ID.AB_TEST_SELECT}
            aria-label={t("modules.abTests.select")}
            className="h-9 min-w-48 rounded-md text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {abTests.map((abTest) => (
              <SelectItem key={abTest.ab_test_key} value={abTest.ab_test_key}>
                {abTest.ab_test_key}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <Table>
        <TableCaption className="sr-only">
          {t("modules.abTests.caption", { abTest: selectedABTest.ab_test_key })}
        </TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>{t("modules.abTests.figure")}</TableHead>
            {arms.map((arm) => (
              <TableHead key={arm.arm} data-testid={DATA_TEST_ID.ARM_HEADER} className="text-right font-mono">
                {arm.arm}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((rowId) => (
            <TableRow key={rowId} data-testid={DATA_TEST_ID.ROW} data-row={rowId}>
              <TableCell className="text-muted-foreground">{t(`modules.abTests.rows.${rowId}`)}</TableCell>
              {arms.map((arm) => (
                <TableCell key={arm.arm} className="text-right tabular-nums">
                  {cell(rowId, arm)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
