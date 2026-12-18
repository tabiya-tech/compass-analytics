import { useTranslation } from "react-i18next";
import type { ABTest } from "@/analytics/analytics.types";
import { formatNumber } from "@/components/charts/chart-scale";
import { Panel } from "@/components/shared/Panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const uniqueId = "c3f1a8d2-5b47-4e96-8a0c-2d7e91b4f650";

export const DATA_TEST_ID = {
  PANEL: `ab-test-comparison-panel-${uniqueId}`,
  AB_TEST_SELECT: `ab-test-comparison-ab-test-select-${uniqueId}`,
  ARM_HEADER: `ab-test-comparison-arm-header-${uniqueId}`,
  ROW: `ab-test-comparison-row-${uniqueId}`,
  UNAVAILABLE: `ab-test-comparison-unavailable-${uniqueId}`,
  LOADING: `ab-test-comparison-loading-${uniqueId}`,
};

/** The id of the row of exposed users, which every comparison starts with. */
export const EXPOSED_ROW_ID = "exposed";

/** An arm's figure in one row, and its share of the row's base, if it has one. */
export interface Figure {
  value: string;
  share?: number;
}

/** A row of the comparison, after the exposed users. */
export interface ABTestComparisonRow {
  id: string;
  label: string;
}

/** One arm of the A/B test: its exposed users, and its figure in each row. */
export interface ABTestComparisonArm {
  arm: string;
  exposedUsers: number;
  /** By row id. Null when the arm's figures are loading, or could not be loaded. */
  figures: Readonly<Record<string, Figure>> | null;
}

export interface ABTestComparisonProps {
  abTests: readonly ABTest[];
  selectedABTest: ABTest;
  onSelectABTest: (abTestKey: string) => void;
  /** What the figures are, e.g. the module they come from. */
  description: string;
  rows: readonly ABTestComparisonRow[];
  arms: readonly ABTestComparisonArm[];
  isLoading?: boolean;
}

/**
 * A module's figures, arm by arm, for one A/B test: how many users each arm reached, then the rows. Each arm counts only
 * its exposed users, from their first exposure, so the arms compare like for like.
 */
export function ABTestComparison({
  abTests,
  selectedABTest,
  onSelectABTest,
  description,
  rows,
  arms,
  isLoading = false,
}: Readonly<ABTestComparisonProps>) {
  const { t } = useTranslation();
  // Dims figures being refreshed, like ModuleBody. A first load has none to dim: its placeholders say it's loading,
  // and the panel keeps full contrast.
  const isRefreshing = isLoading && arms.some((arm) => arm.figures !== null);

  const unavailable = (
    <span data-testid={DATA_TEST_ID.UNAVAILABLE} className="text-muted-foreground">
      {t("modules.abTests.unavailable")}
    </span>
  );

  const cell = (rowId: string, arm: ABTestComparisonArm) => {
    if (rowId === EXPOSED_ROW_ID) return <span>{formatNumber(arm.exposedUsers)}</span>;
    if (!arm.figures) {
      return isLoading ? <Skeleton data-testid={DATA_TEST_ID.LOADING} className="ml-auto h-4 w-12" /> : unavailable;
    }
    const figure = arm.figures[rowId];
    if (!figure) return unavailable;
    return (
      <span>
        {figure.value}
        {figure.share !== undefined && (
          <span className="ml-1.5 text-muted-foreground">{t("modules.abTests.share", { share: figure.share })}</span>
        )}
      </span>
    );
  };

  const allRows: readonly ABTestComparisonRow[] = [
    { id: EXPOSED_ROW_ID, label: t("modules.abTests.rows.exposed") },
    ...rows,
  ];

  return (
    <Panel
      testId={DATA_TEST_ID.PANEL}
      title={t("modules.abTests.title")}
      description={description}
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
          {allRows.map((row) => (
            <TableRow key={row.id} data-testid={DATA_TEST_ID.ROW} data-row={row.id}>
              <TableCell className="text-muted-foreground">{row.label}</TableCell>
              {arms.map((arm) => (
                <TableCell key={arm.arm} className="text-right tabular-nums">
                  {cell(row.id, arm)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
