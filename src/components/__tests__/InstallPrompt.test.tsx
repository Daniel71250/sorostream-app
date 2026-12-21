import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { triggerInstallPrompt } = vi.hoisted(() => ({
  triggerInstallPrompt: vi.fn(),
}));

vi.mock("@/src/lib/pwa", () => ({
  MIN_ENGAGEMENT_MS: 120_000,
  onInstallPromptChange: () => () => {},
  triggerInstallPrompt,
}));

import InstallPrompt from "@/src/components/InstallPrompt";

const VISIT_COUNT_KEY = "sorostream_visit_count";

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as any;
});

describe("InstallPrompt visit count", () => {
  it("increments the visit count only once per browser session across remounts", () => {
    const first = render(<InstallPrompt />);
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("1");
    first.unmount();

    render(<InstallPrompt />);
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("1");
  });
});

describe("InstallPrompt handleInstall", () => {
  beforeEach(() => {
    // Second visit so the prompt is shown on mount.
    localStorage.setItem(VISIT_COUNT_KEY, "1");
  });

  it.each(["accepted", "unavailable"] as const)(
    "hides the prompt when the outcome is %s",
    async (outcome) => {
      triggerInstallPrompt.mockResolvedValue(outcome);
      render(<InstallPrompt />);

      fireEvent.click(screen.getByRole("button", { name: "Install" }));

      await waitFor(() =>
        expect(screen.queryByTestId("pwa-install-prompt")).not.toBeInTheDocument(),
      );
    },
  );

  it("keeps the prompt visible when the outcome is dismissed", async () => {
    triggerInstallPrompt.mockResolvedValue("dismissed");
    render(<InstallPrompt />);

    fireEvent.click(screen.getByRole("button", { name: "Install" }));

    await waitFor(() => expect(triggerInstallPrompt).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Install" })).not.toBeDisabled(),
    );
    expect(screen.getByTestId("pwa-install-prompt")).toBeInTheDocument();
  });
});
