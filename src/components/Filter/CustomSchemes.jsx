import { useState } from "react";
import { Button, Input } from "antd";
import styles from "./LanguagePicker.module.less";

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

export default function CustomSchemes({ schemes, current, onChange }) {
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const normalized = draft.trim().replace(/[-/／ 　]/g, "－");
  const rename = editing === "rename";
  const renamed = (name) =>
    inScheme(name, current) ? normalized + name.slice(current.length) : name;
  const valid =
    normalized &&
    normalized.split("－").every(Boolean) &&
    (rename
      ? !normalized.startsWith(current + "－") &&
        new Set(schemes.map((s) => renamed(s.name))).size === schemes.length
      : !schemes.some((s) => s.name === normalized));
  function save() {
    if (!valid) return;
    const next = rename
      ? schemes.map((s) => ({ ...s, name: renamed(s.name) }))
      : [...schemes, { name: normalized, names: [] }];
    onChange(next, normalized);
    setEditing("");
  }
  return (
    <div className={styles.filters}>
      <label>
        自选方案
        <select
          aria-label="自选方案"
          value={current}
          onChange={(e) => {
            setEditing("");
            onChange(schemes, e.target.value);
          }}
        >
          {schemes.map((s) => (
            <option key={s.name}>{s.name}</option>
          ))}
        </select>
      </label>
      {editing ? (
        <>
          <Input
            autoFocus
            aria-label="方案名称"
            placeholder="方案名称"
            value={draft}
            style={{ width: 130 }}
            onChange={(e) => setDraft(e.target.value)}
            onPressEnter={(e) => {
              if (!e.nativeEvent.isComposing) save();
            }}
          />
          <Button size="small" disabled={!valid} onClick={save}>
            保存
          </Button>
          <Button size="small" onClick={() => setEditing("")}>
            取消
          </Button>
        </>
      ) : (
        <>
          <Button
            size="small"
            onClick={() => {
              setDraft("");
              setEditing("create");
            }}
          >
            新建
          </Button>
          <Button
            size="small"
            onClick={() => {
              setDraft(current);
              setEditing("rename");
            }}
          >
            改名
          </Button>
        </>
      )}
    </div>
  );
}
