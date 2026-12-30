import { DEFAULT_SETTINGS, ESTIMATES } from "./defaults.js";

/** Saved or restored settings with anything missing filled in from the defaults. */
export function mergeSettings(saved = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    fixedCosts: { ...DEFAULT_SETTINGS.fixedCosts, ...saved?.fixedCosts },
    advanced: { ...DEFAULT_SETTINGS.advanced, ...saved?.advanced },
  };
}

/** True while a setting still equals its placeholder ("mpg", "advanced.bufferHours", ...). */
export function isEstimate(settings, path) {
  const value = path.startsWith("advanced.") ? settings.advanced[path.slice(9)] : settings[path];
  return value === ESTIMATES[path];
}

export function usesEstimates(settings) {
  return Object.keys(ESTIMATES).some((path) => isEstimate(settings, path));
}
