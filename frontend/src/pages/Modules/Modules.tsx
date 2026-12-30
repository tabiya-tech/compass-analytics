import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MODULE_IDS, useAccess } from "@/access/AccessContext";
import { routerPaths } from "@/app/routerPaths";
import { EmptyState } from "@/components/shared/EmptyState";
import { ScreenHead } from "@/components/shared/ScreenHead";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BuildYourProfileABTests } from "@/pages/Modules/components/ABTestComparison";
import { ModuleBody } from "@/pages/Modules/components/ModuleBody";
import { ModuleHeader } from "@/pages/Modules/components/ModuleHeader";
import { ModuleTimeline } from "@/pages/Modules/components/ModuleTimeline";
import { useModuleMetrics } from "@/pages/Modules/hooks/use-module-metrics";
import { moduleSectionElementId, rendersModulesInline } from "@/pages/Modules/utils";
import { formatDateRangeLabel } from "@/pages/Overview/utils";

const uniqueId = "2e94b7f0-6a58-4c31-bd27-90e4a1c8536d";

export const DATA_TEST_ID = {
  CONTAINER: `modules-container-${uniqueId}`,
  SECTION: `modules-section-${uniqueId}`,
  LOADING: `modules-loading-${uniqueId}`,
  ERROR: `modules-error-${uniqueId}`,
  STALE_WARNING: `modules-stale-warning-${uniqueId}`,
};

const PADDING = "px-8";

function ModulesSkeleton() {
  return (
    <div data-testid={DATA_TEST_ID.LOADING} className={`grid gap-8 ${PADDING}`}>
      <Skeleton className="h-28 rounded-card" />
      <Skeleton className="h-16 w-96 max-w-full rounded-card" />
      <div className="grid gap-6 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-card" />
        <Skeleton className="h-36 rounded-card" />
      </div>
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}

/**
 * Every deployed module's figures on one screen, in deployment order, under a
 * timeline that jumps between them. A single-module deployment never gets here:
 * Overview carries its module instead.
 */
export function Modules() {
  const { t } = useTranslation();
  const { activeModules } = useAccess();
  // Skip fetch on single-module deployments that redirect to Overview.
  const { metrics, isModuleLoading, error, reload } = useModuleMetrics({
    enabled: !rendersModulesInline(activeModules),
  });

  if (rendersModulesInline(activeModules)) return <Navigate to={routerPaths.ROOT} replace />;

  const hasTimeline = Boolean(metrics && metrics.modules.length > 0);

  return (
    // The shell's SidebarInset is the page's <main>, so this is a section of it.
    <div data-testid={DATA_TEST_ID.CONTAINER} className="grid content-start gap-5 pb-20">
      <div className={`grid gap-2 pt-8 ${PADDING}`}>
        <ScreenHead
          eyebrow={t("modules.eyebrow")}
          title={t("modules.title")}
          description={
            metrics ? t("modules.description", { range: formatDateRangeLabel(metrics.dateRange) }) : undefined
          }
        />
        {hasTimeline && <p className="text-muted-foreground text-[15px]">{t("modules.timelineHint")}</p>}
      </div>

      {hasTimeline && metrics && (
        <ModuleTimeline
          className={PADDING}
          modules={metrics.modules.map((module) => ({
            id: module.moduleId,
            startedPercentage: module.startedPercentage,
          }))}
        />
      )}

      {/* A failed refetch keeps the last good figures on screen, and says so alongside them. */}
      {error && metrics && (
        <p role="alert" data-testid={DATA_TEST_ID.STALE_WARNING} className={`text-sm text-destructive ${PADDING}`}>
          {t("modules.error")}
        </p>
      )}

      {error && !metrics && (
        <div data-testid={DATA_TEST_ID.ERROR} className={PADDING}>
          <EmptyState message={t("modules.error")} action={{ label: t("common.retry"), onClick: reload }} />
        </div>
      )}

      {!metrics && !error && <ModulesSkeleton />}

      {metrics?.modules.map((module, index) => (
        <section
          key={module.moduleId}
          id={moduleSectionElementId(module.moduleId)}
          data-testid={DATA_TEST_ID.SECTION}
          data-module={module.moduleId}
          // Jumped-to sections stop below the sticky timeline rather than under it.
          className={cn("grid scroll-mt-36 content-start gap-6", index > 0 && "pt-6", PADDING)}
        >
          <ModuleHeader moduleId={module.moduleId} />
          <ModuleBody metrics={module} isLoading={isModuleLoading(module.moduleId)} />
          {module.moduleId === MODULE_IDS.BUILD_YOUR_PROFILE && <BuildYourProfileABTests />}
        </section>
      ))}
    </div>
  );
}
