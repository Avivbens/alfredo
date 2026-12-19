import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { decryptSelection } from '../services/passwords/password-retry.service';
import { decryptPdf } from '../services/pdf/pdf-unlock.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the PDF files to decrypt first');
      return;
    }

    const lines = await decryptSelection(paths, decryptPdf);
    if (lines.length > 0) {
      notify(lines.join('\n'));
    }
  } catch (error) {
    notify(toFailureMessage('decrypt the PDF', error));
  }
})();
