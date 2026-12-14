import React, { useEffect, useState } from 'react';
import badgeStyles from "@/components/AutoFitText/index.module.less";
import Book from "@/components/Book";
import SearchInput from "@/components/SearchInput";
import logo from '@/assets/webp/logo.webp';
import styles from "./index.module.less";
import { useNavigate } from "react-router";
import { Divider, Skeleton, Table, Tree } from 'antd';
import { request } from '../../utils/request';
import WordPointDetails from '../../components/Filter/WordPointDetails';
import useStore from '@/store';
import { JianCheng } from '../../utils/constant';
import { showDialectInfo } from '../../components/DialectInfo';
import CollapsibleContent from './components/CollapsibleContent';
import { generateColorOrGradient, getBackgroundColorFromItem, isApple, logoLargeUrl, isSafari } from '../../utils';
import { ProjectOutlined } from '@ant-design/icons'
import Dialog from '../../components/Dialog';
import DialectTable from './components/DialectTable';

const BookSkeletons = () => {
  const skeleton = new Array(100).fill().map((item, index) => {
    return <Skeleton.Node
      key={`skeleton_node_${index}`}
      active
      style={{
        width: 130,
        height: 180,
        marginRight: 20,
        marginBottom: 20,
      }}
    />
  })

  // return isApple() && isSafari()
  return isApple()
    ? skeleton
    : <CollapsibleContent height={650}>
      {skeleton}
    </CollapsibleContent>
}
const Books = ({ children }) => {
  const { store } = useStore()
  const books = (store?.dialectInfos ?? []).map((item) => (
    <div
      className={styles.book_item}
      key={item[JianCheng]}
      onClick={() => {
        showDialectInfo({
          color: getBackgroundColorFromItem(item),
          dialectName: item[JianCheng]
        })
      }}
    >
      <Book
        name={item[JianCheng]}
        color={getBackgroundColorFromItem(item)}
      />
    </div>
  ))
  // return isApple() && isSafari()
  return isApple()
    ? <>{books}{children}</>
    : <CollapsibleContent height={650}>
      {books}{children}
    </CollapsibleContent>
}

/**
 * 主页组件，用于展示主页内容，包括 Logo 和搜索输入框。
 *
 * @param {Object} props - 组件属性。
 */
const Index = (props) => {
  let navigate = useNavigate();
  const { store } = useStore()
  // console.log('store', store)
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [catalogError, setCatalogError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setCatalogError(false);
    request({ url: '/words/tables' }).then(({ data }) => {
      if (active) setTables(data);
    }).catch(() => { if (active) setCatalogError(true); });
    return () => { active = false; };
  }, [attempt]);

  const colorFor = table => getBackgroundColorFromItem(
    store.dialectInfos.find(info => info[JianCheng] === table.point) || table.metadata
  ) || getBackgroundColorFromItem(table.metadata) || '#666666';
  const wordCatalog = compact => <section aria-label="词表" style={{ width: '100%' }}>
    <Divider>词表{tables.length > 0 && `（${tables.length}）`}</Divider>
    {catalogError && <button type="button" onClick={() => setAttempt(a => a + 1)}>重新加载词表</button>}
    {compact ? <Table size="small" pagination={false} scroll={{ y: 500 }}
      dataSource={tables} rowKey={table => table.source + '/' + table.point}
      columns={[
        { title: '語言', dataIndex: 'point',
          filters: tables.map(table => ({ text: table.point, value: table.point })),
          filterSearch: true, onFilter: (value, table) => table.point === value,
          render: (point, table) => <button type="button" aria-label={`查看${point}词表详情`}
            className={badgeStyles.auto_fit_text}
            style={{ border: 0, background: generateColorOrGradient(colorFor(table)) }}
            onClick={() => setSelectedTable(table)}>{point}</button> },
        { title: '词条数', dataIndex: 'count', align: 'right', sorter: (a, b) => a.count - b.count }
      ]} /> : tables.map(table => <button key={table.source + '/' + table.point} type="button"
      aria-label={`${table.point}词表，${table.count} 条`}
      onClick={() => setSelectedTable(table)}
      className={styles.book_item}
      style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}>
      <Book name={table.point} color={colorFor(table)} />
    </button>)}
  </section>;
  const [openTableDialog, setOpenTableDialog] = useState(false)

  /**
   * 处理搜索动作，通过更新 URL 来设置新的搜索查询。
   *
   * @param {any} value - 要搜索的值。
   */
  const onSearch = async (value) => {
    navigate('/search?q=' + encodeURIComponent(value));
  };

  const handleShowDialectTable = () => {
    setOpenTableDialog(true)
  }



  return (
    <div className={styles.index}>
      <div className={`${styles.main_box} box`}>
        <div className={styles.logo_box}>
          <img className={`logo ${styles.logo}`} id="logo"
            src={logoLargeUrl}
            alt="Logo" />
        </div>
        <SearchInput
          style={{
            marginTop: '100px'
          }}
          onSearch={onSearch}
        />
        {/* <Tree
          treeData={store.dialectDistrictTree}
          height={233}
          defaultExpandAll
          titleRender={(item) => {
            return item.title
          }}
          style={{ border:'1px solid red', width: '500px' }}
        /> */}
      </div>
      <div className={styles.book_box}>
        <Divider className={styles.book_divider}>
          已收录
          <ProjectOutlined onClick={handleShowDialectTable} style={{
            marginLeft: 5,
            cursor: 'pointer',
            color: 'var(--color)'
          }} />
        </Divider>

        {/* <DialectTable dataSource={store?.dialectInfos ?? []} /> */}
        {
          (store?.dialectInfos ?? []).length > 0 ? <Books>{wordCatalog(false)}</Books> : <BookSkeletons />
        }
      </div>
      <Dialog
        open={openTableDialog}
        onCancel={() => setOpenTableDialog(false)}
        onClose={() => setOpenTableDialog(false)}
        drawerProps={{
          footer: null
        }}
        modalProps={{
          footer: null,
          width: '800px'
        }}
      >
        <DialectTable dataSource={store?.dialectInfos ?? []} />
        {wordCatalog(true)}
      </Dialog>
      {selectedTable && <WordPointDetails dialectName={selectedTable.point} metadata={selectedTable.metadata} count={selectedTable.count}
        color={colorFor(selectedTable)} onClose={() => setSelectedTable(null)} />}
    </div>
  );
};

export default Index;



