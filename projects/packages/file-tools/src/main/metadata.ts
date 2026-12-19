import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { showMetadata } from '../services/metadata/metadata-dialog.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the files to show the metadata of first');
      return;
    }

    const lines: string[] = [];
    for (const path of paths) {
      const line = await showMetadata(path);
      if (line !== null) {
        lines.push(line);
      }
    }

    if (lines.length > 0) {
      notify(lines.join('\n'));
    }
  } catch (error) {
    notify(toFailureMessage('show the metadata', error));
  }
})();
