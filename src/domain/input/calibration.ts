export interface ControllerProfile {
  readonly deadzone: number;
  readonly steering: number;
  readonly clutch: number;
}

export const DEFAULT_PROFILE: ControllerProfile = Object.freeze({
  deadzone: 12,
  steering: 100,
  clutch: 100,
});

export const PROFILE_LIMITS = {
  deadzone: [0, 40],
  steering: [50, 150],
  clutch: [50, 150],
} as const;

export function normalizeProfile(value: unknown): ControllerProfile {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  function field(key: keyof ControllerProfile) {
    const candidate = input[key];
    const [min, max] = PROFILE_LIMITS[key];
    return typeof candidate === "number" && Number.isFinite(candidate)
      ? Math.max(min, Math.min(max, Math.round(candidate)))
      : DEFAULT_PROFILE[key];
  }
  return { deadzone: field("deadzone"), steering: field("steering"), clutch: field("clutch") };
}
