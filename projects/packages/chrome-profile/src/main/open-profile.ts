import { FastAlfred } from 'fast-alfred';
import { toErrorMessage } from '../common/error.util';
import { notify } from '../common/notify.util';
import { openProfileSchema } from '../models/open-profile.model';
import { openProfile } from '../services/chrome.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const request = openProfileSchema.parse(JSON.parse(alfredClient.input));

    await openProfile(request);
  } catch (error) {
    const message = toErrorMessage(error);

    alfredClient.log(message);
    notify(`⚠️ ${message}`);
  }
})();
