import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { toFailureMessage } from '../../common/failure-message.util';
import { toSignatureText } from '../../common/signature-text.util';
import { readPdfState } from '../pdf/pdf.service';
import { showCopyDialog } from '../system/copy-dialog.service';
import { readSignatureReports } from './signature-report.service';

async function showFileSignatures(path: string, name: string, checksRevocation: boolean): Promise<string | null> {
  const state = await readPdfState(path);
  if (state === 'none') {
    return `Skipped ${name} - not a PDF`;
  }

  if (state === 'encrypted') {
    return `Skipped ${name} - decrypt it first`;
  }

  const bytes = await readFile(path);
  const reports = await readSignatureReports(bytes, checksRevocation);
  const text = toSignatureText(name, reports);
  const copied = await showCopyDialog(text);

  return copied ? `Copied the signatures of ${name}` : null;
}

/** Returns the notification line of this file, or null when the dialog was only closed */
export async function showSignatures(path: string, checksRevocation: boolean): Promise<string | null> {
  const name = basename(path);

  try {
    return await showFileSignatures(path, name, checksRevocation);
  } catch (error) {
    return toFailureMessage(`check the signatures of ${name}`, error);
  }
}
