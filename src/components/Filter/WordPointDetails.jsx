import { Descriptions, Modal } from "antd";
import useStore from "@/store";
import { DialectInfo } from "../DialectInfo";

export default function WordPointDetails({ dialectName, metadata, color, onClose }) {
  const hasCharTable = useStore(state => state.store.dialectInfos.some(info => info.簡稱 === dialectName));
  if (hasCharTable) return <DialectInfo dialectName={dialectName} color={color} onClose={onClose} />;

  const fields = metadata && [
    ["语言", metadata.語言], ["地点", metadata.地點], ["经纬度", metadata.經緯度],
    ["地图集二分区", metadata.地圖集二分區], ["音典分区", metadata.音典分區],
    ["录入人", metadata.錄入人], ["维护人", metadata.維護人],
    ["词表来源", metadata.詞表來源 || metadata.來源 || metadata.字表來源],
    ["参考文献", metadata.參考文獻]
  ];
  return <Modal open title={dialectName} footer={null} onCancel={onClose}>
    {fields ? <Descriptions column={1} items={fields.filter(([, v]) => v && v !== "/")
      .map(([label, value]) => ({ key: label, label, children: String(value) }))} /> : <p>语言点资料暂未载入。</p>}
  </Modal>;
}
