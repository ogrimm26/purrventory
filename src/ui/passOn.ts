import { Platform, Share } from 'react-native';

/** Text out of the app: onto the clipboard, or to another app through the phone's own share sheet. */

/** The browser only: the phone app has no clipboard of ours, its share sheet has "Copy". False if it was refused. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const canSend = () => Platform.OS !== 'web' || typeof navigator.share === 'function';

/** True once it was handed on; false if the sheet was closed. */
export async function sendText(message: string): Promise<boolean> {
  try {
    const r = await Share.share({ message });
    return r?.action !== Share.dismissedAction;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return false;
    throw e;
  }
}
