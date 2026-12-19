import { FastAlfred } from 'fast-alfred';
import { basename, dirname } from 'node:path';
import { toFailureMessage } from '../common/failure-message.util';
import { toItemsLabel } from '../common/items-label.util';
import { notify } from '../common/notify.util';
import { findFreePath, toArchiveName } from '../common/output-path.util';
import { toSelectedPaths } from '../common/selected-paths.util';
import { settingsSchema } from '../models/settings.model';
import { promptPassword } from '../services/passwords/password-prompt.service';
import { revealInFinder } from '../services/system/reveal.service';
import { collectEntries } from '../services/zip/collect-entries.service';
import { writeEncryptedZip } from '../services/zip/zip-writer.service';

(async () => {
  const alfredClient = new FastAlfred();

  try {
    const paths = toSelectedPaths(alfredClient.inputs);
    const [first] = paths;
    if (!first) {
      notify('Select the files to encrypt first');
      return;
    }

    const sources = await collectEntries(paths);
    if (!sources.length) {
      notify('Nothing to encrypt - the selection held no plain files or folders');
      return;
    }

    const { hide_file_names: hideNames } = alfredClient.env.parse(settingsSchema);
    const archiveName = toArchiveName(paths, hideNames);
    const destination = await findFreePath(dirname(first), archiveName);
    const choice = await promptPassword(paths.length, basename(destination));
    if (choice.kind === 'cancelled') {
      return;
    }

    await writeEncryptedZip(sources, destination, choice.password, { hideNames });
    await revealInFinder(destination);

    const summary = `Encrypted ${toItemsLabel(paths.length)} → ${basename(destination)}`;
    const clipboardNote = choice.kind === 'generated' ? ' - the password is on the clipboard' : '';
    notify(`${summary}${clipboardNote}`);
  } catch (error) {
    notify(toFailureMessage('encrypt', error));
  }
})();
