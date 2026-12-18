import { useTranslation } from "react-i18next";
import {
  useABTestComparison,
  type ABTestModuleData,
  type ABTestModuleId,
} from "@/pages/Modules/hooks/use-ab-test-comparison";
import { ABTestComparison } from "./ABTestComparison";
import { MODULE_COMPARISONS, type ModuleComparison } from "./moduleComparisons";

export interface ModuleABTestsProps<M extends ABTestModuleId> {
  moduleId: M;
}

/**
 * The arms of the A/B tests users in scope were exposed to, compared on the module's figures. Nothing without any the
 * module can compare: only Build Your Profile has conversation sessions, so only it compares session-based A/B tests.
 */
export function ModuleABTests<M extends ABTestModuleId>({ moduleId }: Readonly<ModuleABTestsProps<M>>) {
  const { t } = useTranslation();
  const { state, selectABTest } = useABTestComparison(moduleId);
  if (state.status !== "success") return null;

  const comparison = MODULE_COMPARISONS[moduleId] as ModuleComparison<ABTestModuleData[M]>;
  const loaded = state.arms.flatMap((arm) => (arm.data ? [arm.data] : []));

  return (
    <ABTestComparison
      abTests={state.abTests}
      selectedABTest={state.selectedABTest}
      onSelectABTest={selectABTest}
      description={t(`modules.abTests.description.${moduleId}`)}
      rows={comparison.rows(t, loaded)}
      arms={state.arms.map((arm) => ({
        arm: arm.arm,
        exposedUsers: arm.exposedUsers,
        figures: arm.data ? comparison.figures(arm.data) : null,
      }))}
      isLoading={state.isLoading}
    />
  );
}
