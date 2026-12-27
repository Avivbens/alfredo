import { copyToClipboard } from '@alfredo/clipboard';
import { showDialog } from '@alfredo/dialog';
import { toDialogText } from '../../common/metadata-text.util';
import { DIALOG_TITLE } from '../../config/constants';

const COPY = 'Copy';
const CLOSE = 'Close';

/** Resolves to true when the user copied the text */
export async function showCopyDialog(fullText: string): Promise<boolean> {
  const message = toDialogText(fullText);
  const reply = await showDialog({ title: DIALOG_TITLE, message, buttons: [COPY, CLOSE], defaultButton: CLOSE });
  if (reply.button !== COPY) {
    return false;
  }

  await copyToClipboard(fullText);
  return true;
}
