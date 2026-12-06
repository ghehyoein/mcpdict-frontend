import { useMemo, useState } from "react";
import { Button, Empty, Input, Select } from "antd";
import { DownOutlined, RightOutlined, CheckOutlined } from "@ant-design/icons";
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
import { getLocalPageSettingData } from "../../pages/Setting";
import { showDialectInfo } from "../DialectInfo";
import styles from "./LanguagePicker.module.less";

const groupOptions = [
  ["name", "语言点"],
  [DiTuJiErFenQv, "地图集二分区"],
  [YinDianFenQv, "音典分区"],
  ["district", "行政区划"],
  [WeiHuRen, "维护人"],
].map(([value, label]) => ({ value, label }));
const adminFields = [Sheng, Shi, Xian, Zhen, Cun, ZiRanCun];

const fold = (text) => sify(text.normalize("NFC").toLowerCase());

function pointTree(store, group, query, palette) {
  const root = new Map();
  const byName = new Map(
    store.dialectInfos.map((info) => [info[JianCheng], info]),
  );
  for (const name of store.dialectNames) {
    const info = byName.get(name);
    if (!info) continue;
    const admin = adminFields
      .map((field) => info[field])
      .filter((v) => v && v !== "/");
    const fields = [
      name,
      info[YuYan],
      info[DiTuJiErFenQv],
      info[YinDianFenQv],
      info[WeiHuRen],
      ...admin,
    ];
    if (query && !fold(fields.join(" ")).includes(query)) continue;
    const levels =
      group === "district"
        ? admin
        : String(info[group] || "")
            .split("－")
            .filter(Boolean);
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
          members: [],
          branches: new Map(),
        });
      const node = branch.get(key);
      node.members.push(name);
      branch = node.branches;
    }
    branch.set("point:" + name, {
      key: "point:" + name,
      label: name,
      value: name,
      color: info[FenQvEnum[palette].color],
    });
  }
  return root.values();
}

function regionTree(nodes, query) {
  return nodes.flatMap((node) => {
    const match = !query || fold(node.value).includes(query);
    const children = regionTree(node.children || [], match ? "" : query);
    if (
      !match &&
      !children.length &&
      !node.dialects.some((name) => fold(name).includes(query))
    )
      return [];
    return [
      {
        key: node.value,
        label: node.title,
        value: node.value,
        members: node.dialects,
        children,
      },
    ];
  });
}

export default function LanguagePicker({ mode, store, value, onChange, id }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("name");
  const [expanded, setExpanded] = useState(new Set());
  const [collapsedMatches, setCollapsedMatches] = useState(new Set());
  const [palette, setPalette] = useState(() =>
    getLocalPageSettingData().partitionMode === YinDianFenQv
      ? YinDianFenQv
      : DiTuJiErFenQv,
  );
  const multi = mode === "custom";
  const region = mode === "area" || mode === "district";
  const selected = new Set(multi ? value || [] : value ? [value] : []);
  const query = fold(search.trim());
  const tree = useMemo(() => {
    if (!open) return [];
    if (region)
      return regionTree(
        mode === "area" ? store.dialectCateTree : store.dialectDistrictTree,
        query,
      );
    return Array.from(pointTree(store, group, query, palette));
  }, [open, region, mode, store, group, query, palette]);
  const visible = [];
  function visit(nodes, depth) {
    for (const node of nodes) {
      const children = node.branches
        ? [...node.branches.values()]
        : node.children;
      const branch = Boolean(children?.length);
      const unfolded = query
        ? !collapsedMatches.has(node.key)
        : expanded.has(node.key);
      visible.push({ node, depth, branch, unfolded });
      if (branch && unfolded) visit(children, depth + 1);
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
      onChange(names[0]);
      setOpen(false);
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
    else if (multi) choose(node.members);
    else toggle(node.key);
  }

  function selectionState(node) {
    const members = node.members || [node.value];
    if (members.every((name) => selected.has(name))) return true;
    if (members.some((name) => selected.has(name))) return "mixed";
    return false;
  }

  const summary = multi ? `已选 ${selected.size} 个语言点` : value;
  const placeholder = {
    lang: "选择语言点",
    custom: "自选语言点",
    area: "选择语言分区",
    district: "选择行政区",
  }[mode];
  return (
    <div className={styles.picker}>
      <Button
        id={id}
        block
        className={styles.trigger}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {selected.size ? summary : placeholder}
        {open ? <DownOutlined /> : <RightOutlined />}
      </Button>
      {open && (
        <div className={styles.panel}>
          <Input.Search
            aria-label="搜索语言点或分区"
            placeholder="搜索语言点或分区"
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCollapsedMatches(new Set());
            }}
            onPressEnter={(e) => e.preventDefault()}
          />
          {!region && (
            <div className={styles.controls}>
              <Select
                aria-label="分类方式"
                value={group}
                options={groupOptions}
                onChange={(v) => {
                  setGroup(v);
                  setExpanded(new Set());
                }}
              />
              <Button
                onClick={() =>
                  setPalette(
                    palette === YinDianFenQv ? DiTuJiErFenQv : YinDianFenQv,
                  )
                }
              >
                {palette === YinDianFenQv ? "音典配色" : "地图集配色"}
              </Button>
            </div>
          )}
          {visible.length ? (
            <Virtuoso
              key={group + query}
              style={{ height: Math.min(256, visible.length * 36) }}
              data={visible}
              computeItemKey={(_, row) => row.node.key}
              itemContent={(_, { node, depth, branch, unfolded }) => (
                <div
                  className={styles.row}
                  style={{ paddingInlineStart: Math.min(depth, 6) * 12 }}
                >
                  {branch && (
                    <Button
                      type="text"
                      size="small"
                      aria-label={`${unfolded ? "收起" : "展开"}${node.label}`}
                      aria-expanded={unfolded}
                      onClick={() => toggle(node.key)}
                    >
                      {unfolded ? <DownOutlined /> : <RightOutlined />}
                    </Button>
                  )}
                  <button
                    type="button"
                    className={styles.choice}
                    aria-pressed={
                      multi
                        ? selectionState(node)
                        : node.value
                          ? selected.has(node.value)
                          : undefined
                    }
                    onClick={() => selectRow(node)}
                  >
                    {multi && (
                      <span aria-hidden="true">
                        {
                          { true: "☑", mixed: "⊟", false: "☐" }[
                            selectionState(node)
                          ]
                        }
                      </span>
                    )}
                    <span
                      className={node.color ? styles.badge : undefined}
                      style={{
                        background: generateColorOrGradient(node.color),
                      }}
                    >
                      {node.label}
                    </span>
                    {node.members && <small>{node.members.length}</small>}
                    {!multi && selected.has(node.value) && <CheckOutlined />}
                  </button>
                  {node.color && (
                    <Button
                      type="text"
                      size="small"
                      aria-label={`查看${node.label}详情`}
                      onClick={() =>
                        showDialectInfo({
                          dialectName: node.value,
                          color: node.color,
                        })
                      }
                    >
                      ⓘ
                    </Button>
                  )}
                </div>
              )}
            />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="没有匹配的语言点"
            />
          )}
          <div className={styles.controls}>
            {multi && (
              <Button
                size="small"
                disabled={!visible.length}
                onClick={() =>
                  onChange([
                    ...new Set([
                      ...selected,
                      ...tree.flatMap((n) => n.members || [n.value]),
                    ]),
                  ])
                }
              >
                全选{query && "匹配项"}
              </Button>
            )}
            <Button
              size="small"
              disabled={!selected.size}
              onClick={() => onChange(multi ? [] : undefined)}
            >
              清空
            </Button>
            <Button size="small" type="primary" onClick={() => setOpen(false)}>
              完成
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
