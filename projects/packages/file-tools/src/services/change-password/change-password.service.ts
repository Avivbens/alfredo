import { basename } from 'node:path';
import { toChangePasswordSummary } from '../../common/change-password-summary.util';
import { toSuffixedName } from '../../common/output-path.util';
import { checkPdfPassword } from '../../common/password.util';
import { NEW_PASSWORD_SUFFIX } from '../../config/constants';
import type { UnlockedFile } from '../../models/change-password.model';
import { promptPassword } from '../passwords/password-prompt.service';
import type { PromptPasswordOptions } from '../passwords/password-prompt.service';
import { writeCopies } from './copies.service';
import { unlockAll } from './current-password.service';
import { sortSelection } from './selection.service';

const SEVERAL_TARGET = 'copies with the new password';

/** Every copy gets the same new password, so one PDF in the selection sets the limits for all */
function toPromptOptions(files: UnlockedFile[]): PromptPasswordOptions {
  const hasPdf = files.some(({ format }) => format === 'pdf');
  const checkFormat = hasPdf ? checkPdfPassword : undefined;

  return { purpose: 'change', checkFormat };
}

function toTarget(files: UnlockedFile[]): string {
  const [first] = files;
  if (files.length !== 1 || !first) {
    return SEVERAL_TARGET;
  }

  return toSuffixedName(basename(first.path), NEW_PASSWORD_SUFFIX);
}

/**
 * The current password of each file comes first, so a selection that no password opens never asks for a new one.
 * Returns the notification line, or null when the user cancelled.
 */
export async function changePasswords(paths: string[]): Promise<string | null> {
  const { locked, leftOut } = await sortSelection(paths);
  const { unlocked, failed } = await unlockAll(locked);
  const notChanged = [...failed, ...leftOut];
  if (unlocked.length === 0 && notChanged.length === 0) {
    return null;
  }

  if (unlocked.length === 0) {
    return toChangePasswordSummary(notChanged);
  }

  const target = toTarget(unlocked);
  const options = toPromptOptions(unlocked);
  const choice = await promptPassword(unlocked.length, target, options);
  if (choice.kind === 'cancelled') {
    return null;
  }

  const changed = await writeCopies(unlocked, choice.password);

  return toChangePasswordSummary([...changed, ...notChanged]);
}
