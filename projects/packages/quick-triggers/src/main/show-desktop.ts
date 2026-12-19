import { FastAlfred } from 'fast-alfred';
import { showDesktop } from '../services/show-desktop.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    await showDesktop();
  } catch (error) {
    alfredClient.error(error);
  }
})();
