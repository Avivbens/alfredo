import { z } from 'zod';

export const pdfStateSchema = z.enum(['none', 'plain', 'encrypted']);

export type PdfState = z.infer<typeof pdfStateSchema>;

export const pdfDecryptOutcomeSchema = z.enum(['written', 'wrong-password', 'owner-needed', 'failed']);

export type PdfDecryptOutcome = z.infer<typeof pdfDecryptOutcomeSchema>;

export const pdfPasswordCheckSchema = z.enum(['valid', 'wrong-password', 'owner-needed', 'failed']);

export type PdfPasswordCheck = z.infer<typeof pdfPasswordCheckSchema>;

export const pdfLockResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('encrypted'), path: z.string(), destination: z.string() }),
  z.object({ kind: z.literal('not-pdf'), path: z.string() }),
  z.object({ kind: z.literal('already-encrypted'), path: z.string() }),
  z.object({ kind: z.literal('failed'), path: z.string() }),
]);

export type PdfLockResult = z.infer<typeof pdfLockResultSchema>;
