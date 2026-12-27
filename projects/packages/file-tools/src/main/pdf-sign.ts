import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { settingsSchema } from '../models/settings.model';
import { signSelection } from '../services/sign/sign-selection.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the PDF files to sign first');
      return;
    }

    const { signing_certificate: certificatePath } = alfredClient.env.parse(settingsSchema);
    const summary = await signSelection(paths, certificatePath);
    if (summary !== null) {
      notify(summary);
    }
  } catch (error) {
    notify(toFailureMessage('sign the PDF', error));
  }
})();
