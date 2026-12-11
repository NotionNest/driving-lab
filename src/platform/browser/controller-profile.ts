import { normalizeProfile, type ControllerProfile } from "../../domain/input/calibration.ts";

const KEY = "driving-lab:controller-profile:v1";

export function loadControllerProfile(): ControllerProfile {
  try {
    return normalizeProfile(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return normalizeProfile(null);
  }
}

export function saveControllerProfile(profile: ControllerProfile): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(normalizeProfile(profile)));
    return true;
  } catch {
    return false;
  }
}
