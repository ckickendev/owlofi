import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { PhoneInfo } from './diagnostics';

export const appVersion = Constants.expoConfig?.version ?? '-';

export function getPhoneInfo(): PhoneInfo {
  if (Platform.OS === 'android') {
    const { Manufacturer, Model, Release } = Platform.constants;
    return {
      appVersion,
      model: `${Manufacturer} ${Model}`,
      system: `Android ${Release} (API ${Platform.Version})`,
    };
  }
  return {
    appVersion,
    model: Platform.OS,
    system: `${Platform.OS} ${Platform.Version}`,
  };
}
