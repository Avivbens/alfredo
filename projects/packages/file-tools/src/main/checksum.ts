import { FastAlfred } from 'fast-alfred';
import { copyToClipboard } from '@alfredo/clipboard';
import { toChecksumSummary, toChecksumText } from '../common/checksum-text.util';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import type { HashedFile } from '../models/checksum-result.model';
import { hashFile } from '../services/system/checksum.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the files to hash first');
      return;
    }

    const results = await Promise.all(paths.map((path) => hashFile(path)));
    const hashed = results.filter((result): result is HashedFile => result.kind === 'hashed');
    const skippedPaths = results.filter(({ kind }) => kind === 'skipped').map(({ path }) => path);
    if (hashed.length > 0) {
      const text = toChecksumText(hashed);
      await copyToClipboard(text);
    }

    const summary = toChecksumSummary(hashed, skippedPaths);
    notify(summary);
  } catch (error) {
    notify(toFailureMessage('copy the SHA-256', error));
  }
})();
