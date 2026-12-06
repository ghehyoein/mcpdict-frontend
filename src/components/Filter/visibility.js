import data from "./point-flags.json";

export const editors = data.editors;
export const transitions = data.transitions;
const marks = { island: new Set(data.island), history: new Set(data.history) };
export function pointVisible(name, flags = {}) {
  if (flags.transitions && !Object.hasOwn(transitions, name)) return false;
  return Object.entries(marks).every(([key, names]) => {
    if (flags[key] === "only") return names.has(name);
    if (flags[key] === "hide") return !names.has(name);
    return true;
  });
}
export const hasVisibilityFilter = (flags = {}) =>
  flags.transitions ||
  Object.values(flags).some((v) => v === "only" || v === "hide");
