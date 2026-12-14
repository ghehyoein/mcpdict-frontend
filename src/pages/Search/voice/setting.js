import { createContext, useSyncExternalStore } from 'react';
import { getLocalPageSettingData } from '../../../utils/pageSettings';

export const VoiceEnabled = createContext(true);

function subscribe(onChange) {
  const onStorage = event => {
    if (event.key === 'pageSettingData' || event.key === null) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

const read = () => getLocalPageSettingData().voiceEnabled !== false;

export function useVoiceEnabled() {
  return useSyncExternalStore(subscribe, read);
}
