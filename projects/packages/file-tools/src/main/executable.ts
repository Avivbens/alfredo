import { FastAlfred } from 'fast-alfred';
import { toExecutableSummary } from '../common/executable-summary.util';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { makeExecutable } from '../services/system/executable.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the files to make executable first');
      return;
    }

    const results = await Promise.all(paths.map((path) => makeExecutable(path)));
    const skippedPaths = results.filter(({ changed }) => !changed).map(({ path }) => path);
    const changedCount = results.length - skippedPaths.length;
    const summary = toExecutableSummary(changedCount, skippedPaths);
    notify(summary);
  } catch (error) {
    notify(toFailureMessage('make executable', error));
  }
})();
