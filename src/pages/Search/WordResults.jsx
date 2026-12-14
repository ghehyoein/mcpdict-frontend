import { bookTitles } from "../../components/Filter/DictionaryField";
import styles from "./index.module.less";

export default function WordResults({ entries, byLanguage, showSpelling, reference }) {
  return <ul className={styles.words} aria-label="辞典查询结果">
    {entries.map(({ point, head, ipa, spelling, note, sources, field }) =>
      <li key={JSON.stringify([point, head, ipa, spelling, note, field])}>
        <strong>{byLanguage ? point : head}</strong>{" "}
        <span>{byLanguage ? head : point}</span>
        <small>{reference ? bookTitles[field] : sources.split(",").filter(source => source !== "MCPDict").join(" · ")}</small>
        {ipa && <div>{ipa}</div>}
        {showSpelling && spelling && <div>{spelling}</div>}
        {note && <div>{note}</div>}
      </li>)}
  </ul>;
}
