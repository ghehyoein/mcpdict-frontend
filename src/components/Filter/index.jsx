import { useRef, useState } from "react";
import DictionaryField from "./DictionaryField";
import { WordOptions } from "./WordOptions";
import Dialog from "../Dialog";
import { Button, Popover, Radio } from "antd";
import { DownOutlined } from "@ant-design/icons";
import useStore from "@/store";
import {
  clearPageCache,
  selectedDialectNames,
  effectiveVisibility,
} from "../../utils";
import { pointVisible } from "./visibility";
import { schemeMembers, updateSchemeMembers } from "./CustomSchemes";
import LanguagePicker from "./LanguagePicker";
import HanZiSVG from "./svgs/hanzi.svg?react";
import CiDianSVG from "./svgs/cidian.svg?react";
import ZhuShiSVG from "./svgs/zhushi.svg?react";
import DuYinSVG from "./svgs/duyin.svg?react";
import styles from "./LanguagePicker.module.less";

const filterDefaultData = {
  filterMode: "lang",
  dialectName: undefined,
  dialectCustoms: undefined,
  dialectArea: undefined,
  dialectDistrict: undefined,
  queryType: "hanzi",
};

export const getLocalFilterData = () => {
  try {
    const filterDataLocalStr = localStorage.getItem("filterData");
    let filterData;

    if (filterDataLocalStr && filterDataLocalStr !== "undefined") {
      filterData = JSON.parse(filterDataLocalStr);
    } else {
      // 深拷贝默认数据
      filterData = JSON.parse(JSON.stringify(filterDefaultData));
    }

    // 字段补全
    for (const key in filterDefaultData) {
      const defaultFieldVal = filterDefaultData[key];
      if (filterData[key] === undefined) {
        filterData[key] = defaultFieldVal;
      }
    }

    if (filterData.queryType === "cidian") {
      filterData.queryType = !filterData.dictionaryField || filterData.dictionaryField === "詞表" ? "words" : "reference";
    }
    if (filterData.dictionaryField === "詞表") delete filterData.dictionaryField;
    return filterData;
  } catch (error) {
    console.error("获取筛选本地存储值失败：", error);
    // 深拷贝默认数据
    return JSON.parse(JSON.stringify(filterDefaultData));
  }
};

export const setLocalFilterData = (filterData) => {
  // 输入验证
  if (!filterData || typeof filterData !== "object") {
    console.error("无效的筛选数据");
    return false;
  }

  try {
    localStorage.setItem("filterData", JSON.stringify(filterData));
    return true;
  } catch (error) {
    console.error("设置筛选本地存储值失败：", error);
    return false;
  }
};

const modes = [
  { label: "语言", value: "lang" },
  { label: "自选", value: "custom" },
  { label: "分区", value: "area" },
  { label: "行政区", value: "district" },
];
const queryTypes = [
  { label: "汉字", value: "hanzi", Icon: HanZiSVG },
  { label: "读音", value: "duyin", Icon: DuYinSVG },
  { label: "注释", value: "zhushi", Icon: ZhuShiSVG },
  { label: "词表", value: "words", Icon: CiDianSVG },
  { label: "辞典", value: "reference", Icon: CiDianSVG },
];

export function Filter({
  open,
  setOpen,
  value,
  onChange,
  onSearch,
  single = false,
  hiddenQueryType = false,
  children,
  directory,
}) {
  const { store: charStore } = useStore();
  const store = directory || charStore;
  const triggerRef = useRef(null);
  const [placement, setPlacement] = useState("bottomLeft");
  function sizeMenu(popup) {
    if (!triggerRef.current) return;
    const { width, top, bottom } = triggerRef.current.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportTop = viewport?.offsetTop ?? 0;
    const viewportBottom =
      viewportTop + (viewport?.height ?? document.documentElement.clientHeight);
    // Prefer the space below so the four mode buttons stay accessible above the menu.
    const below = viewportBottom - bottom;
    const above = top - viewportTop;
    const openAbove = below < 112 && above > below;
    setPlacement(openAbove ? "topLeft" : "bottomLeft");
    const room = openAbove ? above : below;
    popup.style.setProperty("--picker-width", width + "px");
    popup.style.setProperty("--picker-height", Math.max(0, room - 12) + "px");
  }
  const mode = single ? "lang" : value.filterMode;
  const visibilityKey = single ? "longVisibility" : "visibility";
  const view = single ? "long" : mode;
  const options = value.pickerOptions?.[view] || {};
  const flags = effectiveVisibility(value, view, visibilityKey);
  function setOptions(next) {
    const updated = {
      ...value,
      pickerOptions: { ...value.pickerOptions, [view]: next },
    };
    if (
      single &&
      value.dialectName &&
      !pointVisible(
        value.dialectName,
        effectiveVisibility(updated, view, visibilityKey),
      )
    ) {
      updated.dialectName = undefined;
    }
    onChange(updated);
  }
  const names = single
    ? [value.dialectName].filter(Boolean)
    : selectedDialectNames(
        value,
        store.dialectCateTree,
        store.dialectDistrictTree,
      );
  const visibleNames = names.filter((name) => pointVisible(name, flags));
  const schemes = value.schemes || [
    {
      name: "默认方案",
      names: value.pointSelections?.custom || value.dialectCustoms || [],
    },
  ];
  const current = value.currentScheme || schemes[0].name;
  function changeScheme(nextSchemes, name) {
    onChange({
      ...value,
      schemes: nextSchemes,
      currentScheme: name,
      pointSelections: {
        ...value.pointSelections,
        custom: schemeMembers(nextSchemes, name),
      },
    });
  }
  function changeSelection(next) {
    if (mode === "custom") {
      const kept = names.filter((name) => !pointVisible(name, flags));
      if (directory) {
        const existing = schemeMembers(schemes, current);
        kept.push(...existing.filter(name => !directory.wordPoints.has(name)));
      }
      changeScheme(
        updateSchemeMembers(schemes, current, [...kept, ...next]),
        current,
      );
      return;
    }
    onChange(
      single
        ? { ...value, dialectName: next[0] }
        : {
            ...value,
            pointSelections: { ...value.pointSelections, [mode]: next },
          },
    );
  }
  function updateFlags(next) {
    const updated = {
      ...value,
      [visibilityKey]: { island: next.island, history: next.history },
    };
    if (single && value.dialectName && !pointVisible(value.dialectName, next)) {
      updated.dialectName = undefined;
    }
    onChange(updated);
  }
  const panel = open && (
    <section
      aria-label="语言点选择器"
      className={styles.panel}
    >
      <LanguagePicker
        schemes={schemes}
        options={options}
        setOptions={setOptions}
        key={mode}
        mode={mode}
        store={store}
        single={single}
        value={visibleNames}
        onChange={changeSelection}
        flags={flags}
        onFlagsChange={updateFlags}
        onDone={() => setOpen(false)}
        onSearch={() => {
          setOpen(false);
          onSearch();
        }}
      />
    </section>
  );
  return (
    <div className={styles.filterForm}>
      {!hiddenQueryType && (
        <Radio.Group
          aria-label="查询类型"
          value={value.queryType}
          options={queryTypes.map(({ Icon, label, ...option }) => ({
            ...option,
            label: (
              <span className={styles.queryType}>
                <Icon />
                {label}
              </span>
            ),
          }))}
          onChange={(e) => { setOpen(false); onChange({ ...value, queryType: e.target.value }); }}
        />
      )}
      {!hiddenQueryType && value.queryType === "words" ? (
        <WordOptions {...{ value, onChange, open, setOpen, onSearch, store }} />
      ) : !hiddenQueryType && value.queryType === "reference" ? (
        <DictionaryField value={value} onChange={next => { setOpen(false); onChange(next); }} names={store.dialectNames} />
      ) : <>
      <Radio.Group
        aria-label="选择模式"
        value={mode}
        block
        optionType="button"
        buttonStyle="solid"
        options={single ? modes.slice(0, 1) : modes}
        onChange={(e) => {
          setOpen(false);
          onChange({ ...value, filterMode: e.target.value });
        }}
      />
      {mode === "custom" && (
        <small className={styles.pendingNote}>自选分区功能待更新</small>
      )}
      {children}
            <Popover
        open={open}
        trigger={[]}
        placement={placement}
        autoAdjustOverflow={false}
        onPopupAlign={sizeMenu}
        arrow={false}
        content={panel}
        overlayClassName={styles.dropdown}
      >
        <Button
          ref={triggerRef}
          aria-label="选择语言点"
          aria-expanded={open}
          block
          className={styles.pointTrigger}
          onClick={() => setOpen(!open)}
        >
          <span>
            {visibleNames.length === 1
              ? visibleNames[0]
              : visibleNames.length
                ? `已选 ${visibleNames.length} 个语言点`
                : "请选择语言点"}
          </span>
          <DownOutlined rotate={open ? 180 : 0} />
        </Button>
      </Popover>
      </>}
    </div>
  );
}

// Each opening gets its own draft. Only an explicit submit applies it to the query.
export function FilterDialog({
  initialValue,
  single = false,
  onClose,
  onSubmit,
}) {
  const [draft, setDraft] = useState(initialValue);
  const [expanded, setExpanded] = useState(false);
  function reset() {
    setExpanded(false);
    setDraft(
      single
        ? {
            ...draft,
            dialectName: undefined,
            longVisibility: undefined,
            pickerOptions: { ...draft.pickerOptions, long: undefined },
          }
        : {
            ...draft,
            ...filterDefaultData, words: undefined, dictionaryField: undefined, readingPoint: undefined,
            dialectName: initialValue.dialectName,
            visibility: undefined,
            pickerOptions: { long: draft.pickerOptions?.long },
            pointSelections: {
              lang: [],
              area: [],
              district: [],
              custom: draft.schemes
                ? schemeMembers(
                    draft.schemes,
                    draft.currentScheme || draft.schemes[0].name,
                  )
                : [],
            },
          },
    );
  }
  return (
    <Dialog
      open
      title={
        <div>
          筛选{" "}
          <small className={styles.cacheHelp}>
            （如遇搜索异常，请
            <button onClick={clearPageCache}>点击此处</button>）
          </small>
        </div>
      }
      cancelText="重置"
      onCancel={reset}
      onClose={onClose}
      onOk={() => onSubmit(draft)}
    >
      <Filter
        open={expanded}
        setOpen={setExpanded}
        single={single}
        hiddenQueryType={single}
        value={draft}
        onChange={setDraft}
        onSearch={() => onSubmit(draft)}
      />
    </Dialog>
  );
}
