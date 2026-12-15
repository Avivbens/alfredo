import { runAppleScript } from '@alfredo/run-applescript';
import { withPassword } from '../common/script-password.util';
import { pdfStateSchema } from '../models/pdf-lock.model';
import type { PdfState } from '../models/pdf-lock.model';
import { ENCRYPT_PDF_SCRIPT, READ_PDF_STATE_SCRIPT } from './pdf.script';

export async function readPdfState(path: string): Promise<PdfState> {
  const raw = await runAppleScript(READ_PDF_STATE_SCRIPT, { language: 'JavaScript', args: [path] });

  return pdfStateSchema.parse(raw);
}

/** Resolves to false when no encrypted copy was written */
export async function writeEncryptedPdf(source: string, destination: string, password: string): Promise<boolean> {
  const script = withPassword(ENCRYPT_PDF_SCRIPT, password);

  try {
    const raw = await runAppleScript(script, { language: 'JavaScript', args: [source, destination] });
    return raw === 'written';
  } catch {
    return false;
  }
}
