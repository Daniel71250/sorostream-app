import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render } from "@testing-library/react";
import InstallPrompt from "@/src/components/InstallPrompt";

vi.mock("@/src/lib/pwa", () => ({
  MIN_ENGAGEMENT_MS: 2 * 60 * 1_000,
  onInstallPromptChange: () => () => {},
  triggerInstallPrompt: vi.fn(),
}));

const VISIT_COUNT_KEY = "sorostream_visit_count";
const SESSION_COUNTED_KEY = "sorostream_session_counted";

/** Simulates closing the browser: sessionStorage is wiped, localStorage persists. */
function closeBrowser() {
  sessionStorage.clear();
}

function visit() {
  const { unmount } = render(<InstallPrompt />);
  unmount();
}

describe("InstallPrompt visit counting (#1134)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("counts a session only once no matter how many times it mounts", () => {
    visit();
    visit();
    visit();

    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("1");
    expect(sessionStorage.getItem(SESSION_COUNTED_KEY)).toBe("1");
  });

  it("resets the session guard on browser close but keeps the cumulative count", () => {
    visit();
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("1");

    closeBrowser();
    expect(sessionStorage.getItem(SESSION_COUNTED_KEY)).toBeNull();
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("1");

    visit();
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("2");
    expect(sessionStorage.getItem(SESSION_COUNTED_KEY)).toBe("1");
  });

  it("accumulates visits across many short sessions without double-counting any", () => {
    for (let session = 1; session <= 5; session++) {
      visit();
      visit(); // remount within the same session must not count again
      expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe(String(session));
      closeBrowser();
    }
    expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe("5");
  });
});
