export const inScheme = (name, root) =>
  name === root || name.startsWith(root + "－");
export const schemeMembers = (schemes, root) => [
  ...new Set(
    schemes.filter((s) => inScheme(s.name, root)).flatMap((s) => s.names),
  ),
];

export function updateSchemeMembers(schemes, root, next) {
  const selected = new Set(next);
  const updated = schemes.map((s) =>
    inScheme(s.name, root)
      ? { ...s, names: s.names.filter((n) => selected.has(n)) }
      : s,
  );
  const assigned = new Set(schemeMembers(updated, root));
  return updated.map((s) =>
    s.name === root
      ? { ...s, names: [...s.names, ...next.filter((n) => !assigned.has(n))] }
      : s,
  );
}
