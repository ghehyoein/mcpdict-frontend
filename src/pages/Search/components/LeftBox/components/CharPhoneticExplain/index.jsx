import React from 'react'
import PlayButton from '../../../../voice/PlayButton';
import styles from './index.module.less'; // 引入 CSS Module 
import { replaceWithCircled, convertPitchNum2Curve, getRealPhoneticAndToneKey } from '@/utils'


/**
 * 
 * @param {Object} props 
 * @param {String} props.phonetic 音标
 * @param {String} props.explain 音标解释
 * @param {{ [key: string]: Array<String> }} props.toneMapConfig 音标map
 * @param {Object} props.localPageSettingData 网页设置
 * @returns React.ReactElement
 */
const CharPhoneticExplain = (props) => {
  const { phonetic, explain, toneMapConfig, localPageSettingData, table, originalReading, fieldIndex } = props;
  // 廣韻 contains transcriptions, descriptions and fanqie alongside columns 5–18 of IPA.
  const playable = phonetic && table && (table !== '廣韻' || (fieldIndex >= 4 && fieldIndex < 18))
    && (table !== '東干語' || fieldIndex === 1);
  const tones = toneMapConfig || {};
  /**
   * 根据音标和设置渲染音标显示
   * @param {string} originPhonetic 
   * @returns React.ReactNode
   */
  function renderPhonetic(originPhonetic = '') {
    const toneType = localPageSettingData.toneType;
    const tonePitchType = localPageSettingData.tonePitchType;
    let { phonetic, toneKey, tonePitch } = getRealPhoneticAndToneKey(originPhonetic, tones)

    const toneMap = tones[toneKey];
    // console.log('phonetic, toneKey', phonetic, toneKey, toneMap)
    if (toneMap) {
      phonetic = phonetic.replace(toneKey, '')
      let tone = ''
      let pitch = tonePitchType === 'hidden'
        ? ''
        : tonePitchType === 'number'
          ? tonePitch
          : tonePitchType === 'curve'
            ? convertPitchNum2Curve(tonePitch)
            : ''

      // 额外处理一下并排的情况
      if (toneType === 'bingPai') {
        tone = toneMap[2]
        pitch = tonePitch
        // console.log('first', {
        //   tone,
        //   pitch
        // })
        phonetic = <div style={{ display: 'inline-flex' }}>
          <div>{phonetic}</div>
          <div>
            <div style={{ fontSize: 8, }}>{pitch || ' '}</div>
            <div style={{ fontSize: 8, }}>{tone || ' '}</div>
          </div>
        </div>
      } else { // 其他情况正常处理
        if (toneType === 'pinYin') {
          tone = toneKey
        } else if (toneType === 'baSheng') {
          tone = replaceWithCircled(toneKey);
        } else if (toneType === 'siSheng') {
          tone = replaceWithCircled(toneMap[2]);
        } else if (toneType === 'pingShangQvRu') {
          tone = toneMap[3];
        } else if (toneType === 'siJiao') {
          tone = toneMap[4];
        } else if (toneType === 'hidden') {
          // 隐藏调就不用管
        }
        phonetic = <div style={{ display: 'inline-flex' }}>
          <div>{phonetic}</div>
          <div style={
            tonePitchType === 'curve' ? {} : { fontSize: 8 }
          }>{pitch}</div>
          <div>{tone}</div>
        </div>
      }
    }

    return phonetic
  }
  /**
   * 替换解释中的星号标记为波浪号
   * @param {string} str 
   * @returns string
   */
  function renderExplain(str) {
    return str.replace(/\*([^*])\*/gu, '～').replaceAll(' ', '');
  }

  return <div className={styles.phonetic_explain}>
    {
      phonetic && <span className={styles.phonetic}>
        {renderPhonetic(phonetic)}
        {playable && <PlayButton key={table + phonetic} table={table} tones={tones}
          ipa={originalReading || phonetic} preferred={originalReading ? phonetic : ''} />}
      </span>
    }
    {
      explain && <span className={styles.explain}>{renderExplain(explain)}</span>
    }
  </div>
}


export default CharPhoneticExplain