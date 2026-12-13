import { Select } from "antd";
export const bookTitles = { 詞表: "词表", 全部辭典: "全部辞典", 說文: "说文解字", 集韻: "集韵", 康熙: "康熙字典", 匯纂: "古音汇纂", 漢大: "汉语大字典",
  異體字: "异体字", 字形變體: "字形变体", 字形描述: "字形描述", 部件檢索: "部件检索", 兩分: "两分", 總筆畫數: "总笔画数", 部首餘筆: "部首余笔",
  五筆畫: "五笔画", 五筆86: "五笔86", 五筆98: "五笔98", 五筆06: "五笔06", 倉頡三代: "仓颉三代", 倉頡五代: "仓颉五代", 倉頡六代: "仓颉六代", 山人: "山人", 讀音候選: "读音候选" };

export default function DictionaryField({ value, onChange, names }) {
  return <>
    <Select aria-label="辞典项目" value={value.dictionaryField || "詞表"}
      options={Object.entries(bookTitles).map(([value, label]) => ({ value, label }))}
      onChange={dictionaryField => onChange({ ...value, dictionaryField })}/>
    {value.dictionaryField === "讀音候選" && <Select aria-label="读音候选语言点" showSearch
      placeholder="请选择语言点" value={value.readingPoint}
      options={names.map(name => ({ value: name, label: name }))}
      onChange={readingPoint => onChange({ ...value, readingPoint })}/>}
  </>;
}
