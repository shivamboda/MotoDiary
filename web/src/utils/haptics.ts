import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

// Light vibrations for key moments. Silently does nothing on the web or unsupported phones.
const native = Capacitor.isNativePlatform();

/** Tiny tap, e.g. opening a form. */
export function tapHaptic() {
  if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

/** Confirmation buzz after saving something. */
export function successHaptic() {
  if (native) Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

/** Warning buzz, e.g. before deleting. */
export function warningHaptic() {
  if (native) Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
}
