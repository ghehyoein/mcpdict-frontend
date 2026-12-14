import { useContext, useState } from 'react';
import { VoiceEnabled } from './setting';
import { message } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import { voice } from './player';
import styles from './PlayButton.module.less';

export default function PlayButton({ table, ipa, preferred = '', tones }) {
  const [phase, setPhase] = useState('idle');
  if (!useContext(VoiceEnabled)) return null;
  const busy = phase === 'loading' || phase === 'synthesizing';
  const label = '播放模拟发音';
  function play(event) {
    event.stopPropagation();
    let hint;
    const key = 'dictionary-voice';
    voice.play({ table, ipa, preferred, tones: JSON.stringify(tones || {}) }, state => {
      setPhase(state);
      clearTimeout(hint);
      if (state === 'loading' || state === 'synthesizing') {
        hint = setTimeout(() => message.loading({
          key, duration: 0, content: state === 'loading' ? '正在加载模拟发音引擎…' : '正在合成模拟发音…',
        }), 250);
      } else if (state === 'failed' || state === 'unsupported') {
        message.warning({ key, content: state === 'failed'
          ? '模拟发音加载失败，请检查网络或使用新版浏览器重试' : '暂时无法模拟此读音' });
      } else message.destroy(key);
    });
  }
  return <button type="button" className={styles.play} title={label}
    aria-label={`${label}，${table} ${preferred || ipa}`} aria-busy={busy}
    data-phase={phase} onClick={play}>
    {busy ? <LoadingOutlined /> :
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2 9.5A1.5 1.5 0 0 1 3.5 8H7l5-4.3c.8-.7 2-.15 2 .9v14.8c0 1.05-1.2 1.6-2 .9L7 16H3.5A1.5 1.5 0 0 1 2 14.5z"/>
        <path d="M16.6 8.4a5.2 5.2 0 0 1 0 7.2m2.7-10a9.2 9.2 0 0 1 0 12.8"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"/>
      </svg>}
  </button>;
}
