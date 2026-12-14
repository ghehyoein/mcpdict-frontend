import React from 'react'
import styles from './index.module.less'
import { AppstoreOutlined, ClearOutlined, MailOutlined, SaveOutlined, SettingOutlined } from '@ant-design/icons';
import { Menu } from 'antd';
import { Button, Checkbox, Form, Input } from 'antd';
import { Radio, Switch } from 'antd';
import { getLocalPageSettingData, setLocalPageSettingData } from '../../utils/pageSettings';
export { getLocalPageSettingData, setLocalPageSettingData } from '../../utils/pageSettings';
import { useEffect } from 'react';
import { usePad } from '../../utils/hooks';
import { message } from 'antd';
import { clearPageCache } from '../../utils';
import { Divider } from 'antd';


export default () => {
  const [form] = Form.useForm();
  const isPad = usePad()

  const handleFinish = (values) => {
    if (setLocalPageSettingData({ ...getLocalPageSettingData(), ...values })) {
      message.success('设置成功')
    } else {
      message.error('设置未保存，请检查浏览器存储权限')
    }
  };

  const handleClearPageCache = async () => {
    clearPageCache()
  }

  useEffect(() => {
    const pageSettingData = getLocalPageSettingData()
    form.setFieldsValue(pageSettingData)
  }, [])

  return (
    <div className={`${styles.setting_box} box`}>
      <Form
        form={form}
        layout="horizontal"
        labelCol={{
          span: 6,
        }}
        wrapperCol={{
          span: 18,
        }}
        // disabled
        style={{
          maxWidth: 600,
        }}
        labelAlign="left"
        onFinish={handleFinish}
        autoComplete="off"
      >
        <Form.Item
          label="调类样式"
          name="toneType"
          rules={[
            {
              required: true,
              message: '请选择调类样式',
            },
          ]}
        >
          <Radio.Group
            // optionType="button"
            options={[
              {
                label: '拼音：12345678',
                // baShengShuZi
                value: 'pinYin', // 拼音
              },
              {
                label: '八声：①③⑤⑦',
                value: 'baSheng', // 8声
                // disabled: true,
              },
              {
                label: '四声：①②③④',
                value: 'siSheng', // 4声
                // disabled: true,
              },
              {
                label: '汉字：平上去入',
                value: 'pingShangQvRu', // 平上去入
                // disabled: true,
              },
              {
                label: '四角：꜀平꜂上去꜄入꜆',
                value: 'siJiao', // 四角
                // disabled: true,
              },
              {
                label: '并排：上排调值、下排调类',
                value: 'bingPai', // 上排调值下排调类
                // disabled: true,
              },
              {
                label: '隐藏',
                value: 'hidden',
                // disabled: true,
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          label="调值样式"
          name="tonePitchType"
          rules={[
            {
              required: true,
              message: '请选择调值样式',
            },
          ]}
        >
          <Radio.Group
            // optionType="button"
            options={[{
              label: '曲线',
              value: 'curve',
              // disabled: true,
            }, {
              label: '数字',
              value: 'number',
              // disabled: true,
            }, {
              label: '隐藏',
              value: 'hidden',
            }
            ]} />
        </Form.Item>
        <Form.Item label="模拟发音" name="voiceEnabled" valuePropName="checked" required
          extra="关闭后隐藏字典里的播放按钮，并停止预加载语音资源。">
          <Switch checkedChildren="开" unCheckedChildren="关" />
        </Form.Item>
        <Divider></Divider>
        {/* <Form.Item
          label="字音查询页格式"
          name="searchPageFormat"
          rules={[
            {
              required: true,
              message: '请选择字音查询页格式',
            },
          ]}
        >
          <Radio.Group optionType="button" options={[{
            label: '标签列表',
            value: 'labelList',
          }, {
            label: '表格',
            value: 'table',
            // disabled: true,
          }]} />
        </Form.Item> */}
        <Form.Item
          label="长文注音页格式"
          name="longSearchPageFormat"
          rules={[
            {
              required: true,
              message: '请选择长文注音页格式',
            },
          ]}
        >
          <Radio.Group
            // optionType="button"
            options={[
              { value: 1, label: 'IPA' },
              { value: 2, label: 'IPA+字' },
              { value: 3, label: 'IPA+曲折线调值' },
              { value: 4, label: 'IPA+曲折线调值+字' },
              { value: 5, label: 'IPA+调类' },
              { value: 6, label: 'IPA+调类+字' },
              { value: 7, label: 'IPA+曲折线调值+调类' },
              { value: 8, label: 'IPA+曲折线调值+调类+字' },
            ]} />
        </Form.Item>
        <Form.Item
          label="地图页标点样式"
          name="mapPageMarkerSize"
          rules={[
            {
              required: true,
              message: '请选择地图页标点样式',
            },
          ]}
        >
          <Radio.Group
            // optionType="button"
            options={[
              { value: 'normal', label: '正常' },
              { value: 'small', label: '小号' }, 
              { value: 'ipa', label: 'IPA' }, 
              { value: 'point', label: '圆点' }, 
            ]} />
        </Form.Item>


        <Form.Item label={isPad ? false : null}>
          <Button icon={<SaveOutlined />} type="primary" htmlType="submit" style={{ marginRight: 12 }}>
            保存
          </Button>
          <Button icon={<ClearOutlined />} onClick={handleClearPageCache} >
            清除页面缓存
          </Button>
        </Form.Item>
      </Form>
    </div>
  )
}
