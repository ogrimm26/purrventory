import { Platform } from 'react-native';

/** Browsers may clear a site's data when the phone runs short of space; once there is something to lose, ask this one not to. */
let asked = false;
export function keepData() {
  if (Platform.OS !== 'web' || asked) return;
  asked = true;
  navigator.storage?.persist?.().catch(() => {});
}
