import { z } from 'zod';
import { runAppleScript } from '@alfredo/run-applescript';
import { WRITE_CLEAN_DOCUMENT_SCRIPT } from './document-clean.script';

const cleanDocumentKindSchema = z.enum(['pdf', 'image', 'none', 'failed']);

export type CleanDocumentKind = z.infer<typeof cleanDocumentKindSchema>;

/**
 * Writes the clean copy itself for an image or a PDF. `none` means another kind of file, which the caller copies.
 * `failed` means an image or a PDF that it could not write clean, which the caller must not copy.
 */
export async function writeCleanDocument(source: string, destination: string): Promise<CleanDocumentKind> {
  const raw = await runAppleScript(WRITE_CLEAN_DOCUMENT_SCRIPT, {
    language: 'JavaScript',
    args: [source, destination],
  });

  return cleanDocumentKindSchema.parse(raw);
}
