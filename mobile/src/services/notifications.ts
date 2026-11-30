import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Snapshot } from '../domain/rules.ts';
const SESSION = 'focus-farm-session';
const REMINDER = 'focus-farm-reminder';
export async function requestReminders() {
    // Android DEFAULT notification importance is 3.
    if (Platform.OS === 'android')
        await Notifications.setNotificationChannelAsync('focus', { name: 'Focus sessions', importance: 3, sound: 'default' });
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted)
        permission = await Notifications.requestPermissionsAsync();
    return permission.granted;
}
let scheduleKey: string | null = null;
let reminderKey = '';
let queue: Promise<void> = Promise.resolve();
export function syncSessionNotification(s: Snapshot) {
    const next = queue.then(async () => {
        const session = s.session;
        const running = session?.status === 'running';
        const key = s.settings.notifications === 'true' && running ? `${session.id}:${session.deadline}` : '';
        const reminder = s.settings.reminder === 'true' && !running ? `on:${s.settings.reminder_hour || '18'}` : 'off';
        try {
            // A daily reminder never interrupts an active focus session.
            if (reminder !== reminderKey) {
                await setDailyReminder(reminder !== 'off', Number(s.settings.reminder_hour || 18));
                reminderKey = reminder;
            }
            if (key === scheduleKey)
                return;
            await Notifications.cancelScheduledNotificationAsync(SESSION);
            if (key && session?.deadline && session.deadline > Date.now()) {
                const permission = await Notifications.getPermissionsAsync();
                if (permission.granted)
                    await Notifications.scheduleNotificationAsync({ identifier: SESSION, content: { title: 'Focus finished', body: 'Your session is complete. Take a break away from the screen.', sound: 'default' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(session.deadline), channelId: 'focus' } });
            }
            scheduleKey = key;
        }
        catch {
            scheduleKey = null;
            reminderKey = '';
        }
    });
    queue = next.catch(() => { });
    return next;
}
export async function setDailyReminder(enabled: boolean, hour = 18) {
    await Notifications.cancelScheduledNotificationAsync(REMINDER);
    if (enabled)
        await Notifications.scheduleNotificationAsync({ identifier: REMINDER, content: { title: 'A little time for you', body: 'If it suits your day, your focus farm is here. No rush.' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'focus' } });
}
