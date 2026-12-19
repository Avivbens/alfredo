import { FastAlfred } from 'fast-alfred';
import { DockNotification } from '../common/dock-notification.enum';
import { sendDockNotification } from '../services/dock/dock.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    await sendDockNotification(DockNotification.SHOW_DESKTOP);
  } catch (error) {
    alfredClient.error(error);
  }
})();
