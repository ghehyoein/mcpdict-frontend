import React, { useState, useEffect, useRef } from "react";
import styles from "./index.module.less";
import { voice } from "./voice/player";
import { VoiceEnabled, useVoiceEnabled } from "./voice/setting";
import WordResults from "./WordResults";
import { request } from "../../utils/request";
import { effectiveVisibility } from "../../utils";
import { pointVisible, hasVisibilityFilter } from "../../components/Filter/visibility";
import SearchInput from "@/components/SearchInput";
import LogoBlock from "@/components/LogoBlock";
// import Skeleton from "@/components/Skeleton";
import NoData from "@/components/NoData";
import { makeBr, str2List } from "@/utils";
import { fetcher } from "@/utils/request";
import { queryChars } from "@/services";
import { useNavigate, useParams, useSearchParams } from "react-router";
import NProgress from "nprogress";
import LeftBox from "./components/LeftBox";
import RightBox from "./components/RightBox";
import {
  extractHanzi,
  unicodeLengthIgnoreSequence,
} from "@vearvip/hanzi-utils";
import { Button, FloatButton, message } from "antd";
import { showDialectMap } from "../../components/DialectMap";
import { formatSearchData, getSearchDialectList, groupVariants } from "../../utils";
import useStore from "@/store";
import { useAsyncEffect } from "ahooks";
import { getLocalFilterData } from "../../components/Filter";
import { queryCharsByType } from "../../services";
import { useMobile } from "../../utils/hooks";
import eventBus from '../../event/bus';
import { DuYin, HanZi, YuYan, ZhuShi, ZiZu } from "../../utils/constant";

const waitLoadDialectInfos = () => {
  return new Promise((resolve, reject) => {
    const intervalId = setInterval(() => {
      if (window.dialectInfosWasReady) {
        clearInterval(intervalId);
        resolve();
      }
    }, 80);
  });
};


/**
 * 搜索组件，用于展示和处理搜索功能。
 *
 * @param {Object} props - 组件属性。
 */
const Search = (props) => {
  const navigate = useNavigate();
  const isMobile = useMobile();
  const { store, setStore } = useStore();
  const [searchParams] = useSearchParams();
  const [searchData, setSearchData] = useState([]);

  const voiceEnabled = useVoiceEnabled();
  useEffect(() => {
    if (!voiceEnabled) return;
    const warm = () => {
      if (!document.hidden && !navigator.connection?.saveData) {
        try { voice.prepare(); } catch { /* Retry when the user requests playback. */ }
      }
    };
    const timer = window.setTimeout(warm, 300);
    const onVisibility = () => { if (document.hidden) voice.cancel(); else warm(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      voice.reset();
    };
  }, [voiceEnabled]);

  const requestId = useRef(0);
  const [words, setWords] = useState(null);
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(false);
  /**
   * 计算属性，用于检查搜索数据是否为空。
   *
   * @returns {boolean} 如果没有搜索数据或数据为空，则返回 true；否则返回 false。
   */
  const searchDataIsEmpty = (searchData) =>
    !searchData || searchData.length === 0;

  /**
   * 处理搜索动作，通过更新 URL 来设置新的搜索查询。
   *
   * @param {string} value - 要搜索的值。
   * @param {string} needSearch - 是否需直接搜索，而不是通过刷新页面的方式搜索
   */
  const onSearch = async (value, needSearch = false) => {
    const q = searchParams.get("q");
    if (needSearch || q === value) {
      searchByType(value);
    } else {
      navigate(`/search?q=${encodeURIComponent(value)}`, { replace: true });
    }
  };


  /**
   * 根据提供的值执行搜索。
   *
   * @param {string} value - 要搜索的值。
   */
  const searchByType = async (value, cursors = [0]) => {
    voice.cancel();
    const id = ++requestId.current;
    if (cursors.length === 1 && cursors[0] === 0) setPage(null);
    const filterData = getLocalFilterData();
    if (!value && filterData.queryType !== "words") {
      setWords(null);
      setSearchData([]);
      return;
    }

    setLoading(true);
    NProgress.start();

    if (["words", "reference"].includes(filterData.queryType)) {
      try {
        if (filterData.queryType === "reference") {
          const { data } = await request({ url: "/words/reference", method: "POST", data: {
            text: value || "", field: filterData.dictionaryField || "全部辭典", point: filterData.readingPoint, offset: cursors.at(-1),
          } });
          if (id === requestId.current) {
            setWords({ entries: data.entries, reference: true });
            setPage({ cursors, next: data.nextCursor });
          }
          return;
        }
        const options = filterData.words || {};
        const mode = options.filterMode || "lang";
        let points = options.pointSelections?.[mode];
        if (mode === "custom" && !points) {
          points = filterData.schemes?.find(s => s.name === filterData.currentScheme)?.names || [];
        }
        const flags = effectiveVisibility(options);
        if (hasVisibilityFilter(flags)) {
          points ??= (await request({ url: "/words/tables" })).data.map(table => table.point);
          points = points.filter(name => pointVisible(name, flags));
        }
        const { data } = await request({ url: "/words/search", method: "POST",
          data: { text: value || "", points, offset: cursors.at(-1), byLanguage: Boolean(options.byLanguage) } });
        if (id !== requestId.current) return;
        setWords({ entries: data.entries, byLanguage: options.byLanguage, showSpelling: options.showSpelling !== false });
        setPage({ cursors, next: data.nextCursor });
      } catch (error) {
        if (id === requestId.current) { setWords(null); setSearchData([]); setPage(null); message.error("辞典查询失败"); }
      } finally {
        if (id === requestId.current) { setLoading(false); NProgress.done(); }
      }
      return;
    }
    setWords(null);
    // console.log('', JSON.parse(JSON.stringify({
    //   filterData,
    //     'store.dialectCateTree': store.dialectCateTree,
    //     'store.dialectDistrictTree': store.dialectDistrictTree, 
    // })))
    let dialectList = getSearchDialectList(
      filterData,
      store.dialectCateTree,
      store.dialectDistrictTree,
      store.dialectNames
    );
    if (dialectList === null) {
      setSearchData([]);
      setLoading(false);
      NProgress.done();
      return;
    }
    // console.log('🐍', {
    //   filterData: JSON.parse(JSON.stringify(filterData)),
    //   dialectList: JSON.parse(JSON.stringify(dialectList)),
    //   value,

    // })

    try {
      const charList = extractHanzi(value);
      let result = null; 
      let groupVariantList = [];
      let charGroupList = [];
      if (filterData.queryType === 'hanzi') {
        result = await queryChars({
          charList,
          dialectList,
          queryType: filterData.queryType
        });
        groupVariantList = groupVariants(
          charList,
          result?.data?.variants ?? []
        );
      } else {
         result = await queryCharsByType({
          queryStr: value,
          after: cursors[cursors.length - 1],
          dialectList,
          queryType: filterData.queryType
        });
        if (id !== requestId.current) return;
        setPage({ cursors, next: result.data.nextCursor });
        const variants = result?.data?.variants ?? []
        groupVariantList = groupVariants(
          variants,
          variants
        );
      }
 
      groupVariantList.forEach((groupItem) => {
        charGroupList = [
          ...charGroupList,
          ...formatSearchData(result?.data?.data, groupItem.variants, groupItem.char, store.dialectSort)
        ]
      });
      console.log('charGroupList', charGroupList)
      if (id === requestId.current) setSearchData(charGroupList);
    } catch (error) {
      console.error("error", error);
      // message.error(error.message)
    } finally {
      if (id === requestId.current) { setLoading(false); NProgress.done(); }
    }
  };



  useAsyncEffect(async () => {
    const q = searchParams.get("q");
    // await waitLoadDialectInfos();
    NProgress.start();
    const { queryType } = getLocalFilterData();
    if (q || queryType === "words") {
      if (
        !["words", "reference"].includes(queryType) && (
        !store.dialectInfos ||
        !Array.isArray(store.dialectInfos) ||
        store.dialectInfos.length === 0)
      ) {
        console.warn("⚠️ dialectInfos 尚未准备好");
        return;
      }
      searchByType(q);
    } else {
      voice.cancel();
      requestId.current++;
      setWords(null);
      setPage(null);
      setLoading(false);
      setSearchData([]);
      NProgress.done();
    }
  }, [searchParams, store]);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    const handler = (...args) => {
      // console.log('searchEventBus', args)
      onSearch(...args);
    }
    eventBus.on('SEARCH_EVENT', handler)
    return () => eventBus.off('SEARCH_EVENT', handler)
  }, [store, searchParams])


  return (
    <VoiceEnabled.Provider value={voiceEnabled}>
      {
        !isMobile &&
        (
          <div className={styles.search_bar}>
            <div className={styles.logo_block}>
              <LogoBlock />
            </div>
            <SearchInput
              defaultValue={searchParams.get("q") || ""}
              onSearch={onSearch}
              style={{ width: "100%" }}
            />

          </div>)
      }
      {page && (page.cursors.length > 1 || page.next != null) && (
        <nav className={styles.pages} aria-label="搜索结果分页">
          <Button disabled={loading || page.cursors.length === 1} onClick={() => searchByType(searchParams.get("q"), page.cursors.slice(0, -1))}>上一页</Button>
          <span>第 {page.cursors.length} 页</span>
          <Button disabled={loading || page.next == null} onClick={() => searchByType(searchParams.get("q"), [...page.cursors, page.next])}>下一页</Button>
        </nav>
      )}
      <div className={styles.search_content}>
        {words ? (words.entries.length ? <WordResults {...words} /> : <NoData />) : !!searchParams.get("q") && !searchDataIsEmpty(searchData) ? (
          <LeftBox searchData={searchData} />
        ) : (
          <NoData />
        )}
      </div>
    </VoiceEnabled.Provider>
  );
};

export default Search;
