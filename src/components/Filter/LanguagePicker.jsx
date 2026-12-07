import { useId, useMemo, useRef, useState } from "react";
import { useSize } from "ahooks";
import { Empty, Input } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import { sify } from "chinese-conv";
import { Virtuoso } from "react-virtuoso";
import { generateColorOrGradient } from "../../utils";
import {
  JianCheng,
  YuYan,
  DiTuJiErFenQv,
  YinDianFenQv,
  FenQvEnum,
  Sheng,
  Shi,
  Xian,
  Zhen,
  Cun,
  ZiRanCun,
  WeiHuRen,
} from "../../utils/constant";
import { getLocalPageSettingData } from "../../utils/pageSettings";
import useStore from "@/store";
import { DialectInfo } from "../DialectInfo";
import { pointVisible, editors, transitions } from "./visibility";
import styles from "./LanguagePicker.module.less";

const groupOptions = [
  ["name", "语言点"],
  [DiTuJiErFenQv, "地图集二分区"],
  [YinDianFenQv, "音典分区"],
  ["district", "行政区划"],
  ["person", "录入人／维护人"],
].map(([value, label]) => ({ value, label }));
const adminFields = [Sheng, Shi, Xian, Zhen, Cun, ZiRanCun];

const fold = (text) => sify(text.normalize("NFC").toLowerCase());

function pointTree(
  store,
  group,
  query,
  palette,
  flags,
  includeMaintainers,
  groupedScope,
  schemes,
) {
  const root = new Map();
  for (const info of store.dialectInfos) {
    const name = info[JianCheng];
    if (!pointVisible(name, flags)) continue;
    const admin = adminFields
      .map((field) => info[field])
      .filter((v) => v && v !== "/");
    const split = (raw) =>
      String(raw || "")
        .split("－")
        .filter(Boolean);
    let paths = [group === "district" ? admin : split(info[group])];
    if (group === "custom") {
      paths = schemes
        .filter((s) => s.names.includes(name))
        .map((s) => split(s.name));
      if (!paths.length) paths = [["未分类"]];
    }
    if (group === "person") {
      const people = new Set();
      for (const raw of [
        editors[name] || "（无）",
        includeMaintainers ? info[WeiHuRen] : "",
      ]) {
        for (const person of String(raw || "")
          .split(/[,，、;；]/)
          .map((p) => p.trim())) {
          if (person && person !== "null") people.add(person);
        }
      }
      paths = Array.from(people, (person) => [person]);
    }
    if (flags.transitions) paths.push(...transitions[name].paths.map(split));
    const fields = [
      name,
      info[YuYan],
      info[DiTuJiErFenQv],
      info[YinDianFenQv],
      ...admin,
    ];
    if (group !== "person") fields.push(editors[name], info[WeiHuRen]);
    const pointMatches = !query || fold(fields.join(" ")).includes(query);
    for (const levels of paths) {
      if (!pointMatches && !fold(levels.join(" ")).includes(query)) continue;
      if (!levels.length && groupedScope) continue;
      if (group !== "name" && !levels.length) levels.push("未分类");
      let branch = root;
      const path = [];
      for (const level of levels) {
        path.push(level);
        const key = JSON.stringify(path);
        if (!branch.has(key))
          branch.set(key, {
            key,
            label: level,
            members: new Set(),
            branches: new Map(),
          });
        const node = branch.get(key);
        node.members.add(name);
        branch = node.branches;
      }
      const key = JSON.stringify([...path, null, name]);
      branch.set(key, {
        key,
        label: name,
        value: name,
        color: info[FenQvEnum[palette].color],
        inferred: flags.transitions && transitions[name].inferred,
      });
    }
  }
  return Array.from(root.values());
}

function PickerCheckbox({ state, label, onChange, children }) {
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        aria-label={label}
        checked={state === true}
        ref={(input) => {
          if (input) input.indeterminate = state === "mixed";
        }}
        onChange={onChange}
      />
      <span className={styles.checkMark} aria-hidden="true" />
      {children}
    </label>
  );
}

const visibilityOptions = [
  { value: "only", label: "仅显示" },
  { value: "show", label: "显示" },
  { value: "hide", label: "隐藏" },
];

export default function LanguagePicker({
  mode,
  store,
  value,
  onChange,
  flags,
  onFlagsChange,
  single,
  onDone,
  onSearch,
  options,
  setOptions,
  schemes,
}) {
  const [detail, setDetail] = useState(null);
  const settings = getLocalPageSettingData();
  const palette = useStore((state) => state.pickerPalette);
  const changePalette = useStore((state) => state.setPickerPalette);
  const radioGroup = useId();
  const [search, setSearch] = useState("");
  const group =
    options.group ||
    (mode === "district"
      ? "district"
      : mode === "area"
        ? settings.partitionMode
        : "name");
  const [expanded, setExpanded] = useState(new Set());
  const [collapsedMatches, setCollapsedMatches] = useState(new Set());
  const multi = !single;
  const selected = new Set(value);
  const query = fold(search.trim());
  const tree = useMemo(
    () =>
      pointTree(
        store,
        group,
        query,
        palette,
        flags,
        options.maintainers !== false,
        mode === "area" || mode === "district",
        schemes,
      ),
    [
      store,
      group,
      query,
      palette,
      flags.island,
      flags.history,
      flags.transitions,
      options.maintainers,
      mode,
      schemes,
    ],
  );
  const widthRef = useRef(null);
  const size = useSize(widthRef);
  const columns = Math.max(1, Math.min(4, Math.floor(((size?.width || 0) - 12) / 155)));
  const rows = [];
  function visit(nodes, depth) {
    let row;
    for (const node of nodes) {
      const children = node.branches
        ? [...node.branches.values()]
        : node.children;
      const branch = Boolean(children?.length);
      const unfolded = query
        ? !collapsedMatches.has(node.key)
        : expanded.has(node.key);
      // Keep each expanded branch immediately above its own children.
      if (!row || row.length === columns || (branch && unfolded)) {
        row = [];
        rows.push(row);
      }
      row.push({ node, depth, branch, unfolded });
      if (branch && unfolded) {
        visit(children, depth + 1);
        row = undefined;
      }
    }
  }
  visit(tree, 0);
  function toggle(key) {
    const next = new Set(query ? collapsedMatches : expanded);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    if (query) setCollapsedMatches(next);
    else setExpanded(next);
  }
  function choose(names) {
    if (!multi) {
      onChange(selected.has(names[0]) ? [] : names);
      return;
    }
    const remove = names.every((name) => selected.has(name));
    const next = new Set(selected);
    for (const name of names) {
      if (remove) next.delete(name);
      else next.add(name);
    }
    onChange([...next]);
  }
  function selectRow(node) {
    if (node.value) choose([node.value]);
    else if (multi) choose([...node.members]);
    else toggle(node.key);
  }

  function selectionState(node) {
    const members = node.members ? [...node.members] : [node.value];
    if (members.every((name) => selected.has(name))) return true;
    if (members.some((name) => selected.has(name))) return "mixed";
    return false;
  }

  const groups =
    mode === "area"
      ? groupOptions.filter((o) =>
          [DiTuJiErFenQv, YinDianFenQv].includes(o.value),
        )
      : mode === "lang" || mode === "custom"
        ? [...groupOptions, { value: "custom", label: "自选方案" }]
        : groupOptions;
  return (
    <>
      <div ref={widthRef} className={styles.filters}>
        {Object.entries({ island: "方言岛", history: "历史音" }).map(
          ([key, label]) => (
            <label key={key}>
              {label}
              <select
                aria-label={label}
                value={flags[key] || "show"}
                onChange={(e) =>
                  onFlagsChange({ ...flags, [key]: e.target.value })
                }
              >
                {visibilityOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
      </div>
      <div className={styles.paletteRow}>
        <span>配色方案</span>
        <div
          role="radiogroup"
          aria-label="配色方案"
          className={styles.paletteSwitch}
        >
          {[
            [DiTuJiErFenQv, "地图集配色"],
            [YinDianFenQv, "音典配色"],
          ].map(([key, label]) => (
            <label key={key}>
              <input
                type="radio"
                name={radioGroup}
                checked={palette === key}
                onChange={() => changePalette(key)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      {mode !== "district" && (
        <label className={styles.group}>
          分类方式
          <select
            aria-label="分类方式"
            value={group}
            onChange={(e) => {
              setOptions({ ...options, group: e.target.value });
              setExpanded(new Set());
              setCollapsedMatches(new Set());
            }}
          >
            {groups.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {group === "person" && (
        <PickerCheckbox
          state={options.maintainers !== false}
          label="包含维护人"
          onChange={(e) =>
            setOptions({ ...options, maintainers: e.target.checked })
          }
        >
          包含维护人
        </PickerCheckbox>
      )}
      {group === YinDianFenQv && (
        <PickerCheckbox
          state={Boolean(flags.transitions)}
          label="过渡色"
          onChange={(e) =>
            setOptions({ ...options, group, transitions: e.target.checked })
          }
        >
          过渡色
        </PickerCheckbox>
      )}
      <Input
        className={styles.pointSearch}
        suffix={
          <small className={styles.selectionCount} aria-live="polite">
            已选 {selected.size} 项
          </small>
        }
        placeholder="搜索语言点或分区"
        aria-label="搜索语言点或分区"
        allowClear
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setCollapsedMatches(new Set());
        }}
        onPressEnter={(e) => {
          if (!e.nativeEvent.isComposing) onSearch();
        }}
      />
      {rows.length ? (
        <Virtuoso
          key={group + query}
          style={{ height: Math.min(224, rows.length * 52) }}
          data={rows}
          computeItemKey={(_, row) => row[0].node.key}
          itemContent={(_, row) => (
            <div className={styles.gridRow} style={{ "--columns": columns, paddingInlineStart: Math.min(row[0].depth, 4) * 8 }}>
              {row.map(({ node, branch, unfolded }) => (
                <div
                  className={styles.row}
                  key={node.key}
                >
                  {(multi || node.value) && (
                    <PickerCheckbox
                      state={selectionState(node)}
                      label={`选择${node.label}`}
                      onChange={() => selectRow(node)}
                    />
                  )}
                  <button
                    type="button"
                    className={styles.choice}
                    aria-label={
                      branch
                        ? `${unfolded ? "收起" : "展开"}${node.label}`
                        : `查看${node.label}详情`
                    }
                    aria-expanded={branch ? unfolded : undefined}
                    onClick={() =>
                      branch
                        ? toggle(node.key)
                        : setDetail({
                            dialectName: node.value,
                            color: node.color,
                          })
                    }
                  >
                    {branch && (unfolded ? <DownOutlined /> : <RightOutlined />)}
                    <span
                      className={node.color ? styles.badge : undefined}
                      style={{ background: generateColorOrGradient(node.color) }}
                    >
                      {node.label}
                      {node.inferred && "*"}
                    </span>
                    {node.members && <small>{node.members.size}</small>}
                  </button>
                </div>
              ))}
            </div>
          )}
        />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="没有匹配的语言点"
        />
      )}
      {detail && <DialectInfo {...detail} onClose={() => setDetail(null)} />}
      <div className={styles.controls}>
        {multi && (
          <button
            type="button"
            disabled={!rows.length}
            onClick={() =>
              onChange([
                ...new Set([
                  ...selected,
                  ...tree.flatMap((n) =>
                    n.members ? [...n.members] : [n.value],
                  ),
                ]),
              ])
            }
          >
            全选{query && "匹配项"}
          </button>
        )}
        <button
          type="button"
          disabled={!selected.size}
          onClick={() => onChange([])}
        >
          清空
        </button>
        <button type="button" onClick={onSearch}>
          搜索
        </button>
        {onDone && (
          <button type="button" className={styles.done} onClick={onDone}>
            完成
          </button>
        )}
      </div>
    </>
  );
}
