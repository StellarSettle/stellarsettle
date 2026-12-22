import { afterEach, describe, expect, it, vi } from "vitest";
import { getFeatureFlag, useFeatureFlag } from "./useFeatureFlag";

const env = import.meta.env as unknown as Record<string, string | boolean | undefined>;

describe("feature flags", () => {
  afterEach(() => {
    delete env.VITE_FF_TEST_FLAG;
    vi.restoreAllMocks();
  });

  it("treats unset flags as disabled", () => {
    expect(getFeatureFlag("test_flag")).toBe(false);
  });

  it("enables flags set to true-like values only", () => {
    env.VITE_FF_TEST_FLAG = "true";
    expect(getFeatureFlag("test_flag")).toBe(true);
    env.VITE_FF_TEST_FLAG = "1";
    expect(getFeatureFlag("test_flag")).toBe(true);
    env.VITE_FF_TEST_FLAG = "false";
    expect(getFeatureFlag("test_flag")).toBe(false);
    env.VITE_FF_TEST_FLAG = "yes";
    expect(getFeatureFlag("test_flag")).toBe(false);
  });

  it("accepts either the bare or the VITE_FF_-prefixed name", () => {
    env.VITE_FF_TEST_FLAG = true;
    expect(getFeatureFlag("test_flag")).toBe(true);
    expect(getFeatureFlag("VITE_FF_TEST_FLAG")).toBe(true);
  });

  it("useFeatureFlag returns the resolved flag value", () => {
    env.VITE_FF_TEST_FLAG = "true";
    vi.mock("react", async (importOriginal) => ({
      ...(await importOriginal<typeof import("react")>()),
      useMemo: (factory: () => boolean) => factory(),
    }));
    expect(useFeatureFlag("test_flag")).toBe(true);
  });
});
