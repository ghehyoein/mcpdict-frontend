import React from 'react';
import { Table } from 'antd';
import { useEffect, useState } from 'react';
import CharLabel from '../CharLabel';
import useStore from '@/store';
import CharPhoneticExplain from '../CharPhoneticExplain';
import { showDialectInfo } from '@/components/DialectInfo';
import { getLocalPageSettingData } from '@/pages/Setting';

const CharTable = ({
  searchData = []
}) => {
  const dialects = useStore(state => state.store.dialectInfos);
  const [columns, setColumns] = useState([])
  const [tableData, setTableData] = useState([])
  const localPageSettingData = getLocalPageSettingData();

  const genColumns = (searchData = []) => {
    const charColumns = []
    searchData.forEach(charItem => {
      charColumns.push({
        title: <CharLabel
          char={charItem.char}
        // originChar={charItem.originChar}
        />,
        dataIndex: charItem.char,
        width: 100,
        render: (value, record) => {
          return <div>{record[charItem.char] || '-'}</div>
        }
      })
    })
    const dialectColumn = {
      title: false,
      dataIndex: 'dialectName',
      width: 100,
      fixed: 'left',
      render: (value, record) => {
        return <div
          style={{
            // cursor: 'pointer'
          }}
        >{value}</div>
      }

    }
    setColumns([
      dialectColumn,
      ...charColumns
    ])
  }
  const genTableData = (searchData = []) => {
    const newTableData = []
    searchData.forEach(charItem => {
      for (const { dialectName, infos } of charItem.charInfo) {
        let row = newTableData.find(item => item.dialectName === dialectName);
        if (!row) {
          row = { dialectName };
          newTableData.push(row);
        }
        const tones = dialects.find(item => item.簡稱 === dialectName)?.聲調;
        row[charItem.char] = infos.map((info, index) => (
          <CharPhoneticExplain key={index} localPageSettingData={localPageSettingData}
            table={dialectName} toneMapConfig={tones} {...info} />
        ));
      }
    })
    setTableData(newTableData)

  }

  useEffect(() => {
    genColumns(searchData)
    genTableData(searchData)

  }, [searchData, dialects])

  console.log('searchData', searchData)
  return <Table
    rowKey="dialectName"
    scroll={{
      x: 600,
      y: 600,
    }}
    virtual
    columns={columns}
    dataSource={tableData}
    bordered
    pagination={false}
    style={{
      margin: '10px'
    }}
  />
};



export default CharTable;