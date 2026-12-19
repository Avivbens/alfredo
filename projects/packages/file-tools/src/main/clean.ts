import { FastAlfred } from 'fast-alfred';
import { toCleanSummary } from '../common/clean-summary.util';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { writeCleanCopies } from '../services/clean/clean-copy.service';
import { revealInFinder } from '../services/system/reveal.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the files to remove the metadata from first');
      return;
    }

    const { folder, results } = await writeCleanCopies(paths);
    const cleaned = results.some(({ kind }) => kind === 'cleaned');
    if (cleaned) {
      await revealInFinder(folder);
    }

    const summary = toCleanSummary(folder, results);
    notify(summary);
  } catch (error) {
    notify(toFailureMessage('remove the metadata', error));
  }
})();
