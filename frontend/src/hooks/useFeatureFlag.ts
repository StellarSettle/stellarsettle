import { useMemo } from "react";

type EnvValue = string | boolean | undefined;

/**
 * Reads a feature flag from the Vite environment.
 *
 * Flags are declared as `VITE_FF_<NAME>` variables (see `frontend/.env.example`
 * and CONTRIBUTING.md). A flag is enabled when its value is `true`, `"true"`
 * or `"1"`; anything else, including an unset variable, keeps the flag off so
 * unreleased features stay hidden in production builds.
 */
export function getFeatureFlag(name: string): boolean {
  const key = `VITE_FF_${name.replace(/^VITE_FF_/, "").toUpperCase()}`;
  const value = (import.meta.env as unknown as Record<string, EnvValue>)[key];
  return value === true || value === "true" || value === "1";
}

/** Returns whether the `VITE_FF_<NAME>` feature flag is enabled. */
export function useFeatureFlag(name: string): boolean {
  return useMemo(() => getFeatureFlag(name), [name]);
}

/** Lists flag names that are currently enabled (handy for debugging overlays). */
export function enabledFeatureFlags(names: readonly string[]): string[] {
  return names.filter((name) => getFeatureFlag(name));
}
