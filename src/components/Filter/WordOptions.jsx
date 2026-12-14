import { useEffect, useMemo, useState } from "react";
import { Checkbox } from "antd";
import { request } from "../../utils/request";
import { Filter } from "./index";

export function WordOptions({ value, onChange, store, ...actions }) {
  const [tables, setTables] = useState(null);
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    let current = true;
    request({ url: "/words/tables" }).then(({ data }) => {
      if (current) setTables(data);
    }).catch(() => { if (current) setFailure(true); });
    return () => { current = false; };
  }, []);
  const directory = useMemo(() => {
    const reference = new Map(store.dialectInfos.map(info => [info.簡稱, info]));
    const points = new Map();
    for (const { point, metadata: m, source, count } of tables || []) {
      if (!points.has(point)) {
        const dialect = reference.get(point);
        points.set(point, {
          ...m, 地圖集二分區: m.地圖集二分區 || m.atlas_region || "未分类",
          音典分區: m.音典分區 || m.yindian_region || "未分类",
          省: m.省 || m.province, 市: m.市 || m.city, 縣: m.縣 || m.county,
          鎮: m.鎮 || m.town, 村: m.村 || m.administrative_village, 自然村: m.自然村 || m.natural_village,
          ...dialect, 經緯度: dialect?.經緯度 || m.經緯度,
          coordinateSystem: dialect?.經緯度 ? dialect.coordinateSystem : m.coordinateSystem,
          簡稱: point, wordMetadata: m, wordCount: count, archives: [],
        });
      }
      points.get(point).archives.push({ source, count, credit: m.vocabulary_source || m.詞表來源 || m.來源 || m.字表來源 || m.網站 });
    }
    return { ...store, dialectInfos: [...points.values()], wordPoints: points };
  }, [tables, store]);
  if (failure) return <p role="alert">词表目录读取失败，请重新打开筛选。</p>;
  if (!tables) return <p role="status">正在读取本地词表…</p>;
  const settings = value.words || { filterMode: "lang" };
  const names = directory.dialectInfos.map(info => info.簡稱);
  const mode = settings.filterMode;
  const selections = { ...settings.pointSelections };
  const defaults = mode === "custom"
    ? value.schemes?.find(s => s.name === value.currentScheme)?.names || []
    : names;
  selections[mode] = (selections[mode] ?? defaults).filter(name => directory.wordPoints.has(name));
  return <>
    <div>
      <Checkbox checked={Boolean(settings.byLanguage)} onChange={e => onChange({ ...value, words: { ...settings, byLanguage: e.target.checked } })}>按语言显示</Checkbox>
      <Checkbox checked={settings.showSpelling !== false} onChange={e => onChange({ ...value, words: { ...settings, showSpelling: e.target.checked } })}>显示拼音</Checkbox>
    </div>
    <Filter {...actions} hiddenQueryType directory={directory}
      value={{ ...settings, pointSelections: selections, schemes: value.schemes, currentScheme: value.currentScheme }}
      onChange={({ schemes, currentScheme, ...words }) => onChange({ ...value, schemes, currentScheme, words })}/>
  </>;
}
