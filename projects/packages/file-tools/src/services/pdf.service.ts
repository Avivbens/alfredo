import { runAppleScript } from '@alfredo/run-applescript';
import { pdfDecryptOutcomeSchema, pdfStateSchema } from '../models/pdf-lock.model';
import type { PdfDecryptOutcome, PdfState } from '../models/pdf-lock.model';
import { READ_PDF_STATE_SCRIPT, toDecryptPdfScript, toEncryptPdfScript } from './pdf.script';

export async function readPdfState(path: string): Promise<PdfState> {
  const raw = await runAppleScript(READ_PDF_STATE_SCRIPT, { language: 'JavaScript', args: [path] });

  return pdfStateSchema.parse(raw);
}

/** Resolves to false when no encrypted copy was written */
export async function writeEncryptedPdf(source: string, destination: string, password: string): Promise<boolean> {
  const script = toEncryptPdfScript(password);

  try {
    const raw = await runAppleScript(script, { language: 'JavaScript', args: [source, destination] });
    return raw === 'written';
  } catch {
    return false;
  }
}

export async function writeDecryptedPdf(
  source: string,
  destination: string,
  password: string,
): Promise<PdfDecryptOutcome> {
  const script = toDecryptPdfScript(password);

  try {
    const raw = await runAppleScript(script, { language: 'JavaScript', args: [source, destination] });
    return pdfDecryptOutcomeSchema.parse(raw);
  } catch {
    return 'failed';
  }
}
