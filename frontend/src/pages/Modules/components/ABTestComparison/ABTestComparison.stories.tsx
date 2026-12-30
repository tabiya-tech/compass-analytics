import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ABTestComparison, DATA_TEST_ID } from "./ABTestComparison";
import { COMPASS_LITE_AB_TEST, GIVEN_ROWS, WELCOME_MESSAGE_AB_TEST, WELCOME_MESSAGE_ARMS } from "./fixtures";

const meta = {
  component: ABTestComparison,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="w-260 max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    abTests: [WELCOME_MESSAGE_AB_TEST],
    selectedABTest: WELCOME_MESSAGE_AB_TEST,
    onSelectABTest: fn(),
    description: "Build Your Profile for the users exposed to each arm, counted from their first exposure",
    rows: GIVEN_ROWS,
    arms: WELCOME_MESSAGE_ARMS,
  },
} satisfies Meta<typeof ABTestComparison>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TwoArms: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Compare A/B test arms" })).toBeVisible();
    await expect(canvas.getAllByTestId(DATA_TEST_ID.ARM_HEADER)).toHaveLength(WELCOME_MESSAGE_ARMS.length);
  },
};

export const SeveralABTests: Story = {
  args: { abTests: [WELCOME_MESSAGE_AB_TEST, COMPASS_LITE_AB_TEST] },
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId(DATA_TEST_ID.AB_TEST_SELECT)).toBeEnabled();
  },
};

export const SessionBased: Story = {
  args: { abTests: [COMPASS_LITE_AB_TEST], selectedABTest: COMPASS_LITE_AB_TEST },
};

export const ArmUnavailable: Story = {
  args: { arms: [WELCOME_MESSAGE_ARMS[0], { ...WELCOME_MESSAGE_ARMS[1], figures: null }] },
};

export const Loading: Story = {
  args: { arms: WELCOME_MESSAGE_ARMS.map((arm) => ({ ...arm, figures: null })), isLoading: true },
};
