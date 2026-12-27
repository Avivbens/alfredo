import type { KeyObject } from 'node:crypto';
import { z } from 'zod';

export const certificateInfoSchema = z.object({
  name: z.string(),
  issuer: z.string(),
  validFrom: z.date(),
  validTo: z.date(),
});

export type CertificateInfo = z.infer<typeof certificateInfoSchema>;

/** `certificates` are DER, with the one of the signer first and its issuers after it */
export interface SigningIdentity {
  info: CertificateInfo;
  privateKey: KeyObject;
  certificates: Buffer[];
}

export type CertificateOutcome =
  | { kind: 'opened'; identity: SigningIdentity }
  | { kind: 'expired'; info: CertificateInfo }
  | { kind: 'not-yet-valid'; info: CertificateInfo }
  | { kind: 'wrong-password' }
  | { kind: 'unreadable' };

export interface TrustedTimestamp {
  at: Date;
  certificates: Buffer[];
}

export interface CheckedSignature {
  kind: 'checked';
  content: 'unchanged' | 'added-to';
  signer: CertificateInfo;
  certificates: Buffer[];
  timestamp: TrustedTimestamp | null;
  /** The clock of the signer, which nobody confirmed */
  claimedAt: Date | null;
}

/** What the file proves by itself, before macOS says if the issuer is trusted */
export type PdfSignature = CheckedSignature | { kind: 'changed' } | { kind: 'unsupported'; type: string };

export const signatureTimeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('confirmed'), at: z.date(), authority: z.string() }),
  z.object({ kind: z.literal('claimed'), at: z.date() }),
  z.object({ kind: z.literal('unknown') }),
]);

/** `not-asked` is for an issuer that macOS does not trust, `turned-off` for the choice of the user */
export const revocationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('not-revoked') }),
  z.object({ kind: z.literal('revoked'), at: z.date() }),
  z.object({ kind: z.literal('no-answer') }),
  z.object({ kind: z.literal('not-asked') }),
  z.object({ kind: z.literal('turned-off') }),
]);

export const signatureReportSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('checked'),
    content: z.enum(['unchanged', 'added-to']),
    signer: z.string(),
    issuer: z.string(),
    trusted: z.boolean(),
    revocation: revocationSchema,
    time: signatureTimeSchema,
  }),
  z.object({ kind: z.literal('changed') }),
  z.object({ kind: z.literal('unsupported'), type: z.string() }),
]);

export type SignatureTime = z.infer<typeof signatureTimeSchema>;
export type Revocation = z.infer<typeof revocationSchema>;
export type SignatureReport = z.infer<typeof signatureReportSchema>;

export const signResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('signed'), path: z.string(), destination: z.string(), timestamped: z.boolean() }),
  z.object({ kind: z.literal('not-pdf'), path: z.string() }),
  z.object({ kind: z.literal('encrypted'), path: z.string() }),
  z.object({ kind: z.literal('locked'), path: z.string() }),
  z.object({ kind: z.literal('failed'), path: z.string() }),
]);

export type SignResult = z.infer<typeof signResultSchema>;
