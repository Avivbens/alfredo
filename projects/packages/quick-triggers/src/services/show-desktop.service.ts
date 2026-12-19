import { DockNotification } from '../common/dock-notification.enum';
import { sendDockNotification } from './dock/dock.service';
import { isFullScreenSpace, readScreenState } from './screen.service';
import { leaveFullScreenSpace } from './space.service';

export async function showDesktop(): Promise<void> {
  const state = await readScreenState();
  const fullScreen = isFullScreenSpace(state);
  if (fullScreen) {
    await leaveFullScreenSpace();
  }

  await sendDockNotification(DockNotification.SHOW_DESKTOP);
}
