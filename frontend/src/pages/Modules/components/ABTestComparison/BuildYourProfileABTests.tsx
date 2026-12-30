import { ABTestComparison } from "@/pages/Modules/components/ABTestComparison/ABTestComparison";
import { useABTestComparison } from "@/pages/Modules/hooks/use-ab-test-comparison";

/** The arms of the A/B tests users in scope were exposed to, compared on Build Your Profile. Nothing without any. */
export function BuildYourProfileABTests() {
  const { state, selectABTest } = useABTestComparison();
  if (state.status !== "success") return null;

  return (
    <ABTestComparison
      abTests={state.abTests}
      selectedABTest={state.selectedABTest}
      onSelectABTest={selectABTest}
      arms={state.arms}
      isLoading={state.isLoading}
    />
  );
}
