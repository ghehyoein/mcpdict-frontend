import React, { useState, useEffect, useRef } from 'react';
import { SettingOutlined } from '@ant-design/icons';
import { Button, Input, Popover } from 'antd';
import styles from "./index.module.less";
import { FilterDialog, getLocalFilterData, setLocalFilterData } from '../Filter';
import HistoryRecord, { addHisotryRecordList } from '../HistoryRecord';

/**
 * 搜索输入组件，用于处理用户搜索输入和设置对话框。
 *
 * @param {Object} props - 组件属性。
 * @param {React.CSSProperties} [props.style] - 自定义样式。
 * @param {string} [props.defaultValue] - 默认值。
 * @param {Function} [props.onSearch] - 搜索触发时的回调函数。
 */
const SearchInput = (props) => {
  const [value, setValue] = useState('');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const inputContainerRef = useRef(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [filter, setFilter] = useState(getLocalFilterData);
  const changePickerOpen = (open) => {
    if (open) {
      setFilter(getLocalFilterData());
      setPopoverOpen(false);
    }
    setPickerOpen(open);
    props.onPickerOpenChange?.(open);
  };
  const handleHistoryChange = (historyValue) => {
    setValue(historyValue);
    setPopoverOpen(false);
    props.onSearch && props.onSearch(historyValue);
  }

  const handleSearch = (value) => {
    changePickerOpen(false);
    props.onSearch && props.onSearch(value);
    setPopoverOpen(false);
    addHisotryRecordList(value);
  }

  // 使用 getPopupContainer 将 Popover 内容挂载到同一个容器中
  const getPopupContainer = (triggerNode) => inputContainerRef.current;


  useEffect(() => {
    if (props?.defaultValue !== undefined) {
      setValue(props.defaultValue);
    }
  }, [props.defaultValue]);

  return (
    <div className={styles.input_box} style={props.style || {}}>
      <Button aria-label="筛选" aria-haspopup="dialog" className={styles.setting_btn}
        onClick={() => changePickerOpen(true)}><SettingOutlined /></Button>
      {pickerOpen && <FilterDialog initialValue={filter} onClose={() => changePickerOpen(false)}
        onSubmit={next => {
          setLocalFilterData(next);
          setFilter(next);
          changePickerOpen(false);
          props.onSearch?.(value, value === props.defaultValue);
        }} />}
      <Popover
        placement="bottomLeft"
        trigger={'click'}
        open={popoverOpen && !pickerOpen}
        arrow={false}
        overlayInnerStyle={{
          padding: 0
        }}
        content={<div className={styles.history_record}>
          <HistoryRecord onChange={handleHistoryChange} />
        </div>}
        getPopupContainer={getPopupContainer}
      >
        <div ref={inputContainerRef} className={styles.input_container}>
          <Input
            autoComplete="off"
            id="search_input"
            onFocus={() => {
              setPopoverOpen(true);
            }}
            onBlur={() => {
              setTimeout(() => {
                setPopoverOpen(false);
              }, 240)
            }}
            placeholder={filter.queryType === "cidian" ? (filter.dictionaryField && filter.dictionaryField !== "詞表" ? "请输入辞典查询内容" : "请输入词语、读音、拼音或解释") : "请搜索，单次最多十个汉字"}
            size="large"
            value={value}
            className={styles.input}
            onKeyUp={(event) => {
              if (event.key === 'Enter') {
                handleSearch(value)
              }
            }}
            onClick={() => {
              setPopoverOpen(true);
            }}
            onInput={(event) => {
              setValue(event.target.value);
            }}
          />
        </div>
      </Popover>

      <div className={styles.search_btn} onClick={() => handleSearch(value)}>
        搜 索
      </div>

    </div>
  );
};

export default SearchInput;
