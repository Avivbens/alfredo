import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { settingsSchema } from '../models/settings.model';
import { showSignatures } from '../services/signature-check/signature-dialog.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the PDF files to check first');
      return;
    }

    const { check_revocation: checksRevocation } = alfredClient.env.parse(settingsSchema);
    const lines: string[] = [];
    for (const path of paths) {
      const line = await showSignatures(path, checksRevocation);
      if (line !== null) {
        lines.push(line);
      }
    }

    if (lines.length > 0) {
      notify(lines.join('\n'));
    }
  } catch (error) {
    notify(toFailureMessage('check the signatures', error));
  }
})();
