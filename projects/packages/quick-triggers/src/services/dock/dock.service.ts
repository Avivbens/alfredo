import { runAppleScript } from '@alfredo/run-applescript';
import type { DockNotification } from '../../common/dock-notification.enum';
import { POST_DOCK_NOTIFICATION_SCRIPT } from './dock.script';

export async function sendDockNotification(notification: DockNotification): Promise<void> {
  await runAppleScript(POST_DOCK_NOTIFICATION_SCRIPT, { language: 'JavaScript', args: [notification] });
}
