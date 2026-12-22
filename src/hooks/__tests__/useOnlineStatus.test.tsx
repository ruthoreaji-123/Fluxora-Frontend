import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useOnlineStatus } from "../useOnlineStatus";

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", {
    value,
    configurable: true,
  });
}

describe("useOnlineStatus", () => {
  beforeEach(() => {
    // The hook coalesces connectivity changes for 500ms before publishing.
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    setNavigatorOnline(true);
  });

  it("seeds from navigator.onLine", () => {
    setNavigatorOnline(false);

    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(false);
  });

  it("flips to false on the offline event and back to true on online", () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event("offline"));
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toBe(false);

    act(() => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toBe(true);
  });

  it("ignores connectivity flaps shorter than the settle window", () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event("offline"));
      vi.advanceTimersByTime(100);
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toBe(true);
  });
});
