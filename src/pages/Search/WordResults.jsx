import { useEffect, useState } from "react";
import useStore from "@/store";
import { bookTitles } from "../../components/Filter/DictionaryField";
import WordPointDetails from "../../components/Filter/WordPointDetails";
import badgeStyles from "../../components/AutoFitText/index.module.less";
import { generateColorOrGradient } from "../../utils";
import { FenQvEnum } from "../../utils/constant";
import { request } from "../../utils/request";
import PlayButton from "./voice/PlayButton";
import styles from "./index.module.less";

export default function WordResults({ entries, byLanguage, showSpelling, reference }) {
  const infos = useStore(state => state.store.dialectInfos);
  const palette = useStore(state => state.pickerPalette);
  const [tables, setTables] = useState([]);
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    let active = true;
    request({ url: "/words/tables" }).then(({ data }) => { if (active) setTables(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const details = point => tables.find(t => t.point === point)?.metadata;
  const colorKey = FenQvEnum[palette].color;
  const color = point => infos.find(i => i.簡稱 === point)?.[colorKey] || details(point)?.[colorKey];
  return <>
    <ul className={styles.words} aria-label="辞典查询结果">
      {entries.map(({ point, head, ipa, spelling, note, sources, field }) => {
        const label = reference ? bookTitles[field] : sources.split(",").filter(s => s !== "MCPDict").join(" · ");
        const badge = point && <button type="button" aria-label={`查看${point}详情`}
          className={badgeStyles.auto_fit_text}
          style={{ border: 0, margin: 0, background: generateColorOrGradient(color(point)) || "#666" }}
          onClick={() => setSelected(point)}>{point}</button>;
        return <li key={JSON.stringify([point, head, ipa, spelling, note, field])}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            {byLanguage && badge}<strong>{head}</strong>{!byLanguage && badge}
            {label && <small>{label}</small>}
          </div>
          {ipa && <div>{ipa}{reference && point && (
            <PlayButton table={point} ipa={ipa} tones={infos.find(i => i.簡稱 === point)?.聲調} />
          )}</div>}
          {showSpelling && spelling && <div>{spelling}</div>}
          {note && <div>{note}</div>}
        </li>;
      })}
    </ul>
    {selected && <WordPointDetails dialectName={selected} metadata={details(selected)} count={tables.find(table => table.point === selected)?.count}
      color={color(selected)} onClose={() => setSelected(null)} />}
  </>;
}
