import { Button, Popover, Radio } from "antd";
import { DownOutlined, SettingOutlined } from "@ant-design/icons";
import useStore from "@/store";
import { selectedDialectNames } from "../../utils";
import { effectiveVisibility } from "../../utils";
import { pointVisible } from "./visibility";
import CustomSchemes, {
  schemeMembers,
  updateSchemeMembers,
} from "./CustomSchemes";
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
  { label: "辞典", value: "cidian", Icon: CiDianSVG, disabled: true },
];

export function Filter({
  open,
  setOpen,
  value,
  onChange,
  onSearch,
  single = false,
  hiddenQueryType = false,
  triggerClassName,
}) {
  const { store } = useStore();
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
    <section aria-label="语言点选择器" className={styles.panel}>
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
          onChange={(e) => onChange({ ...value, queryType: e.target.value })}
        />
      )}
      {!single && (
        <Radio.Group
          aria-label="选择模式"
          value={mode}
          optionType="button"
          buttonStyle="solid"
          options={modes}
          onChange={(e) => onChange({ ...value, filterMode: e.target.value })}
        />
      )}
      {mode === "custom" && (
        <CustomSchemes
          schemes={schemes}
          current={current}
          onChange={changeScheme}
        />
      )}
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
    <Popover
      open={open}
      trigger={[]}
      placement="bottomLeft"
      arrow={false}
      content={panel}
      overlayClassName={styles.dropdown}
    >
      <Button
        aria-label="选择语言点"
        aria-expanded={open}
        className={triggerClassName}
        onClick={() => setOpen(true)}
      >
        {triggerClassName ? (
          <SettingOutlined />
        ) : (
          <>
            已选 {visibleNames.length} 个语言点 <DownOutlined />
          </>
        )}
      </Button>
    </Popover>
  );
}
