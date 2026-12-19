import { basename } from 'node:path';
import { copyToClipboard } from '@alfredo/clipboard';
import { showDialog } from '@alfredo/dialog';
import { toFailureMessage } from '../../common/failure-message.util';
import { isFile } from '../../common/is-file.util';
import { toDialogText, toMetadataText } from '../../common/metadata-text.util';
import { DIALOG_TITLE } from '../../config/constants';
import { readMetadata } from './metadata.service';

const COPY = 'Copy';
const CLOSE = 'Close';

async function showFileMetadata(path: string, name: string): Promise<string | null> {
  const file = await isFile(path);
  if (!file) {
    return `Skipped ${name} - not a file`;
  }

  const sections = await readMetadata(path);
  const fullText = toMetadataText(name, sections);
  const message = toDialogText(fullText);
  const reply = await showDialog({ title: DIALOG_TITLE, message, buttons: [COPY, CLOSE], defaultButton: CLOSE });
  if (reply.button !== COPY) {
    return null;
  }

  await copyToClipboard(fullText);
  return `Copied the metadata of ${name}`;
}

/**
 * Returns the notification line for this file, or null when the dialog was only closed.
 * A failure becomes the line of its file, so the files after it still get their dialog.
 */
export async function showMetadata(path: string): Promise<string | null> {
  const name = basename(path);

  try {
    return await showFileMetadata(path, name);
  } catch (error) {
    return toFailureMessage(`show the metadata of ${name}`, error);
  }
}
