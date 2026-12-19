import { runAppleScript } from '@alfredo/run-applescript';
import { pdfDecryptOutcomeSchema, pdfPasswordCheckSchema, pdfStateSchema } from '../../models/pdf-lock.model';
import type { PdfDecryptOutcome, PdfPasswordCheck, PdfState } from '../../models/pdf-lock.model';
import {
  READ_PDF_STATE_SCRIPT,
  toChangePdfPasswordScript,
  toCheckPdfPasswordScript,
  toDecryptPdfScript,
  toEncryptPdfScript,
} from './pdf.script';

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

export async function verifyPdfPassword(path: string, password: string): Promise<PdfPasswordCheck> {
  const script = toCheckPdfPasswordScript(password);

  try {
    const raw = await runAppleScript(script, { language: 'JavaScript', args: [path] });
    return pdfPasswordCheckSchema.parse(raw);
  } catch {
    return 'failed';
  }
}

/** Resolves to false when no copy with the new password was written */
export async function writeChangedPdf(
  source: string,
  destination: string,
  oldPassword: string,
  newPassword: string,
): Promise<boolean> {
  const script = toChangePdfPasswordScript(oldPassword, newPassword);

  try {
    const raw = await runAppleScript(script, { language: 'JavaScript', args: [source, destination] });
    const outcome = pdfDecryptOutcomeSchema.parse(raw);
    return outcome === 'written';
  } catch {
    return false;
  }
}
