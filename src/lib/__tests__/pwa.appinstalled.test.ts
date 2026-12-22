import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

type PwaModule = typeof import("@/src/lib/pwa");

function makeBeforeInstallPromptEvent() {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: "accepted" });
  return event;
}

describe("captureDeferredPrompt appinstalled handler (#1135)", () => {
  let pwa: PwaModule;
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.resetModules();
    pwa = await import("@/src/lib/pwa");
    pwa.captureDeferredPrompt();
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("clears the deferred prompt and notifies later listeners even if one listener throws", async () => {
    let armed = false;
    const throwing = vi.fn(() => {
      if (armed) throw new Error("listener boom");
    });
    const later = vi.fn();

    const offThrowing = pwa.onInstallPromptChange(throwing);
    const offLater = pwa.onInstallPromptChange(later);

    window.dispatchEvent(makeBeforeInstallPromptEvent());
    expect(later).toHaveBeenLastCalledWith(expect.objectContaining({ type: "beforeinstallprompt" }));

    armed = true;
    later.mockClear();
    window.dispatchEvent(new Event("appinstalled"));

    // The throwing listener ran, and the one registered after it still got null.
    expect(throwing).toHaveBeenLastCalledWith(null);
    expect(later).toHaveBeenCalledTimes(1);
    expect(later).toHaveBeenCalledWith(null);
    expect(consoleError).toHaveBeenCalled();

    // _deferredPrompt is null: new subscribers see null and no prompt can be shown.
    const probe = vi.fn();
    const offProbe = pwa.onInstallPromptChange(probe);
    expect(probe).toHaveBeenCalledWith(null);
    await expect(pwa.triggerInstallPrompt()).resolves.toBe("unavailable");

    offThrowing();
    offLater();
    offProbe();
  });
});
