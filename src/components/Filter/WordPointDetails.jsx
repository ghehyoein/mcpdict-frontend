import { Modal } from "antd";

const fields = [
  ["地點"], ["經緯度"], ["地圖集二分區"], ["音典分區"], ["音典過渡分區"], ["詞條數"],
  ["作者"], ["錄入人"], ["維護人"], ["版本"], ["文件名"], ["詞表來源", "來源", "字表來源"],
  ["參考文獻"], ["補充閲讀"], ["發音合作人"], ["詞表修改情況", "字表修改情況"],
  ["詞表品質", "字表品質"], ["詞表品質説明", "詞表品質說明", "字表品質説明"]
];

export default function WordPointDetails({ dialectName, metadata, count, onClose }) {
  const first = keys => keys.map(key => String(metadata?.[key] ?? "").trim())
    .find(value => value && value !== "/");
  const name = first(["語言", "詞表語言"]) || dialectName;
  const explanation = first(["詞表說明", "詞表説明", "词表说明", "說明", "説明", "说明"]);
  const filename = first(["文件名"]);
  const revision = first(["sourceRevision"]);
  const source = filename && /^[0-9a-f]{40}$/i.test(revision || "")
    ? `https://raw.githubusercontent.com/osfans/MCPDict/${revision}/wordtools/tables/data/${encodeURIComponent(filename)}` : null;
  return <Modal open title={name} onCancel={onClose} footer={source &&
    <a href={source} target="_blank" rel="noreferrer">查看完整詞表</a>}>
    {metadata ? <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
      <div><b>名稱：</b>{name}</div>
      {fields.map(keys => {
        const [label] = keys;
        let value = label === "詞條數" ? count : first(keys);
        if (value == null || value === "") return null;
        if (label === "經緯度" && metadata.coordinateSystem) {
          value += metadata.coordinateSystem === "WGS84" ? "（WGS-84）" : "（BD-09）";
        }
        if (label.endsWith("分區") && label !== "音典分區") value = value.split(",")[0].trim();
        const url = first(keys.map(key => key + "網址")) || (label === "文件名" && source);
        return <div key={label} style={label === "作者" ? { marginTop: 12 } : undefined}>
          <b>{label}：</b>{/^https?:\/\//i.test(url || "")
            ? <a href={url} target="_blank" rel="noreferrer">{value}</a> : value}
        </div>;
      })}
      {explanation && <p>{explanation}</p>}
    </div> : <p>词表资料暂未载入。</p>}
  </Modal>;
}
