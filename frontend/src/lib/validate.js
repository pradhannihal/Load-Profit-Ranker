import { FIXED_COST_ITEMS } from "./defaults.js";
import { toNumber } from "./request.js";

// Settings checked here, before anything is sent. A blank required field would
// otherwise be filled in by the server's default without Dad seeing it.
// Paths match the server's error fields so both kinds show in the same place.
const NUMBER_FIELDS = [
  // [path, label, required]
  ["mpg", "MPG", true],
  ["payoutPercent", "Your share", true],
  ["maintenanceCpm", "Maintenance", true],
  ["tiresCpm", "Tires", true],
  ["otherCpm", "Other ($/mi)", false],
  ["targetProfitPerDay", "Lowest profit per day", false],
  ["advanced.avgSpeedMph", "Average speed", true],
  ["advanced.bufferHours", "Buffer per load", true],
  ["advanced.workingDaysPerMonth", "Days worked per month", true],
];

function check(errors, field, label, value, required) {
  const n = toNumber(value);
  if (n == null) {
    if (required) errors[field] = `Enter ${label}.`;
  } else if (Number.isNaN(n)) {
    errors[field] = `${label} must be a number.`;
  } else if (n < 0) {
    errors[field] = `${label} can't be negative.`;
  }
}

/** { "truckSettings.mpg": "Enter MPG.", ... } — empty when everything can be sent. */
export function validateSettings(settings) {
  const errors = {};
  for (const [path, label, required] of NUMBER_FIELDS) {
    const value = path.startsWith("advanced.") ? settings.advanced?.[path.slice(9)] : settings[path];
    check(errors, `truckSettings.${path}`, label, value, required);
  }
  // A blank fixed cost means $0.
  for (const [key, label] of FIXED_COST_ITEMS) {
    check(errors, `truckSettings.fixedCosts.${key}`, label, settings.fixedCosts?.[key], false);
  }
  return errors;
}
