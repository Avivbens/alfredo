import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { changePasswords } from '../services/change-password/change-password.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the zip or PDF files first');
      return;
    }

    const summary = await changePasswords(paths);
    if (summary !== null) {
      notify(summary);
    }
  } catch (error) {
    notify(toFailureMessage('change the password', error));
  }
})();
