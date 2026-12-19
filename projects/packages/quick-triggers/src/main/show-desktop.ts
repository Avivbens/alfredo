import { FastAlfred } from 'fast-alfred';
import { showDesktop } from '../services/show-desktop/show-desktop.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const step = await showDesktop(alfredClient.cache);
    alfredClient.log(`show desktop step: ${step}\n`);
  } catch (error) {
    alfredClient.error(error);
  }
})();
