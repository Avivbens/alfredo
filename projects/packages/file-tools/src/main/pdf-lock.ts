import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { encryptPdfs } from '../services/pdf/pdf-lock.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the PDF files to encrypt first');
      return;
    }

    const summary = await encryptPdfs(paths);
    if (summary !== null) {
      notify(summary);
    }
  } catch (error) {
    notify(toFailureMessage('encrypt the PDF', error));
  }
})();
