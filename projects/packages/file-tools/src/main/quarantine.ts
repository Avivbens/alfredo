import { FastAlfred } from 'fast-alfred';
import { toFailureMessage } from '../common/failure-message.util';
import { notify } from '../common/notify.util';
import { toQuarantineSummary } from '../common/quarantine-summary.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { removeQuarantine } from '../services/system/quarantine.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    if (paths.length === 0) {
      notify('Select the files to remove quarantine from first');
      return;
    }

    const results = await Promise.all(paths.map((path) => removeQuarantine(path)));
    const failedPaths = results.filter(({ removed }) => !removed).map(({ path }) => path);
    const clearedCount = paths.length - failedPaths.length;
    const summary = toQuarantineSummary(clearedCount, failedPaths);
    notify(summary);
  } catch (error) {
    notify(toFailureMessage('remove quarantine', error));
  }
})();
