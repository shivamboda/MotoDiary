import { LocalNotifications } from '@capacitor/local-notifications';
import { getChainLubeInterval, isChainLubeEnabled, isKeyReminderEnabled } from './preferences';

const DEFAULT_BASELINE_KM = 0;
const STORAGE_KEY_LAST_LUBE = 'speedtrack_last_chain_lube_km';
const STORAGE_KEY_LUBE_NOTIFIED_FOR = 'speedtrack_chain_lube_notified_for';

export const NOTIFICATION_IDS = {
  CHAIN_LUBE: 9001,
  KEY_SWITCH: 9002,
} as const;

export const CHANNEL_ID = 'service_reminders';

const STORAGE_KEY_KEY_SWITCH_V2 = 'speedtrack_key_switch_v2';
const STORAGE_KEY_LAST_KEY_MONTH = 'speedtrack_last_key_month';

function getCurrentYearMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Initialize notification channels, setup listeners, and schedule monthly key rotation reminder.
 */
export async function initNotifications(): Promise<void> {
  try {
    const permStatus = await LocalNotifications.checkPermissions();
    if (permStatus.display !== 'granted') {
      await LocalNotifications.requestPermissions();
    }

    // Create high-priority channel on Android
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Bike reminders',
      description: 'Reminders for motorcycle service schedules',
      importance: 4,
      visibility: 1,
      vibration: true,
    });

    // Listen for incoming notifications to mark current month as notified
    try {
      await LocalNotifications.removeAllListeners();
      await LocalNotifications.addListener('localNotificationReceived', (notification) => {
        if (notification.id === NOTIFICATION_IDS.KEY_SWITCH) {
          localStorage.setItem(STORAGE_KEY_LAST_KEY_MONTH, getCurrentYearMonth());
        }
      });
      await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        if (action.notification.id === NOTIFICATION_IDS.KEY_SWITCH) {
          localStorage.setItem(STORAGE_KEY_LAST_KEY_MONTH, getCurrentYearMonth());
        }
      });
    } catch (e) {
      console.warn('Could not register notification listeners:', e);
    }

    if (isKeyReminderEnabled()) {
      await scheduleMonthlyKeySwitch();
    } else {
      await cancelMonthlyKeySwitch();
    }
  } catch (err) {
    console.warn('Local notifications not supported or permission denied:', err);
  }
}

/**
 * Helper to remove delivered key-switch notifications from the device tray.
 */
async function removeKeyDeliveredNotifications(): Promise<void> {
  try {
    const delivered = await LocalNotifications.getDeliveredNotifications();
    const toRemove = delivered.notifications.filter(
      n => n.id === NOTIFICATION_IDS.KEY_SWITCH || n.id === 9902
    );
    if (toRemove.length > 0) {
      await LocalNotifications.removeDeliveredNotifications({ notifications: toRemove });
    }
  } catch (err) {
    console.warn('Error removing delivered notifications:', err);
  }
}

/**
 * Dismisses and cancels any active or pending key switch reminder notifications.
 */
export async function dismissKeySwitchNotification(): Promise<void> {
  try {
    await LocalNotifications.cancel({
      notifications: [
        { id: NOTIFICATION_IDS.KEY_SWITCH },
        { id: 9902 },
      ],
    });
    await removeKeyDeliveredNotifications();
    localStorage.setItem(STORAGE_KEY_LAST_KEY_MONTH, getCurrentYearMonth());
  } catch (err) {
    console.error('Error dismissing key switch notification:', err);
  }
}

/**
 * Cancels the monthly key switch reminder (used when the user turns it off).
 */
export async function cancelMonthlyKeySwitch(): Promise<void> {
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_IDS.KEY_SWITCH }] });
    await removeKeyDeliveredNotifications();
    localStorage.removeItem(STORAGE_KEY_KEY_SWITCH_V2);
  } catch (err) {
    console.warn('Error cancelling key switch reminder:', err);
  }
}

/**
 * Schedules the recurring monthly key switch reminder on the 1st of every month at 9:00 AM.
 * Uses Capacitor's cron `on` schedule which registers a single exact alarm with no repeating intervals.
 * Automatically purges legacy repeating alarms from previous versions.
 */
export async function scheduleMonthlyKeySwitch(): Promise<void> {
  try {
    const v2Initialized = localStorage.getItem(STORAGE_KEY_KEY_SWITCH_V2);

    // If upgrading from v1 or broken repeating schedule, purge old alarms & notifications first
    if (!v2Initialized) {
      try {
        await LocalNotifications.cancel({
          notifications: [{ id: NOTIFICATION_IDS.KEY_SWITCH }],
        });
        await removeKeyDeliveredNotifications();
      } catch (e) {
        console.warn('Error clearing legacy key notification:', e);
      }

      // If today is the 1st of the month, record current month so it doesn't re-alert today
      const now = new Date();
      if (now.getDate() === 1) {
        localStorage.setItem(STORAGE_KEY_LAST_KEY_MONTH, getCurrentYearMonth());
      }
    }

    const pending = await LocalNotifications.getPending();
    const alreadyScheduled = pending.notifications.some(n => n.id === NOTIFICATION_IDS.KEY_SWITCH);

    if (!alreadyScheduled || !v2Initialized) {
      // Schedule using Capacitor's `on` trigger: 1st of month at 9:00 AM.
      // DateMatch automatically advances to next month if this month's 9:00 AM has passed.
      // After firing, TimedNotificationPublisher calculates nextTrigger and sets the next exact alarm.
      // No repeating interval loop!
      await LocalNotifications.schedule({
        notifications: [
          {
            id: NOTIFICATION_IDS.KEY_SWITCH,
            title: 'Switch your key',
            body: 'Monthly reminder to start using your spare key, so both keys stay in working order.',
            channelId: CHANNEL_ID,
          largeIcon: 'ic_notification_large', // full-colour app icon inside the notification
          isExactNotification: false, // no exact-alarm permission (Play policy); a few minutes' leeway is fine
            schedule: {
              on: {
                day: 1,
                hour: 9,
                minute: 0,
              },
              allowWhileIdle: true,
            },
          },
        ],
      });
      localStorage.setItem(STORAGE_KEY_KEY_SWITCH_V2, 'true');
    }
  } catch (err) {
    console.error('Error scheduling monthly key switch reminder:', err);
  }
}

/**
 * Chain lube reminder: due `interval` km after the last lube.
 * Fires one notification per due point (re-arms when the chain is marked as lubed).
 * Returns the km at which it was due when a reminder was raised, else null.
 */
export async function checkAndNotifyChainLube(newOdometerKm: number): Promise<number | null> {
  if (!newOdometerKm || newOdometerKm <= 0 || !isChainLubeEnabled()) return null;

  const { nextDueKm, intervalKm } = getChainLubeInfo();
  if (newOdometerKm < nextDueKm) return null;
  if (localStorage.getItem(STORAGE_KEY_LUBE_NOTIFIED_FOR) === String(nextDueKm)) return null;

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIFICATION_IDS.CHAIN_LUBE,
          title: 'Chain lube due',
          body: `You've ridden ${intervalKm.toLocaleString()} km since the last chain lube (due at ${nextDueKm.toLocaleString()} km).`,
          channelId: CHANNEL_ID,
          largeIcon: 'ic_notification_large', // full-colour app icon inside the notification
          isExactNotification: false, // no exact-alarm permission (Play policy); a few minutes' leeway is fine
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    });
  } catch (err) {
    console.warn('Could not schedule chain lube notification:', err);
  }
  localStorage.setItem(STORAGE_KEY_LUBE_NOTIFIED_FOR, String(nextDueKm));
  return nextDueKm;
}

/**
 * Chain lubes run on a fixed grid of the interval (500, 1,000, 1,500 km… for a 500 km interval).
 * A lube recorded off the grid counts as the previous multiple (8,230 -> 8,000), and the next
 * one is due at the following multiple (8,500). Rounding happens on read, so changing the
 * interval later re-aligns everything automatically.
 */
export function snapToInterval(km: number, intervalKm = getChainLubeInterval()): number {
  return Math.floor(Math.max(0, km) / intervalKm) * intervalKm;
}

/** Last lube (on the interval grid), interval, and the odometer at which the next lube is due. */
export function getChainLubeInfo(): { lastLubedKm: number; intervalKm: number; nextDueKm: number } {
  const stored = localStorage.getItem(STORAGE_KEY_LAST_LUBE);
  const intervalKm = getChainLubeInterval();
  const raw = stored ? parseFloat(stored) || DEFAULT_BASELINE_KM : DEFAULT_BASELINE_KM;
  const lastLubedKm = snapToInterval(raw, intervalKm);
  return { lastLubedKm, intervalKm, nextDueKm: lastLubedKm + intervalKm };
}

/** Records a chain lube at `km` (also re-arms the reminder for the next due point). */
export function setChainLubeBaseline(km: number): void {
  localStorage.setItem(STORAGE_KEY_LAST_LUBE, String(km));
  localStorage.removeItem(STORAGE_KEY_LUBE_NOTIFIED_FOR);
}

