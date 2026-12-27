import { addDays } from 'date-fns';
import { describe, expect, it } from 'vitest';
import type { SignatureReport } from '../models/signature.model';
import { toDialogText } from './metadata-text.util';
import { toSignatureText } from './signature-text.util';

const AT = new Date(2026, 11, 27, 14, 2);
const REPORT: SignatureReport = {
  kind: 'checked',
  content: 'unchanged',
  signer: 'dana@example.com',
  issuer: 'Actalis',
  trusted: true,
  revocation: { kind: 'not-revoked' },
  time: { kind: 'confirmed', at: AT, authority: 'DigiCert, Inc.' },
};

describe('signature-text.util', () => {
  describe('toSignatureText', () => {
    it('should show the signer, the file, the issuer and the time', () => {
      const text = toSignatureText('contract.pdf', [REPORT]);

      expect(text).toBe(
        [
          'contract.pdf - 1 signature',
          '',
          'dana@example.com',
          'File: not changed since this signature',
          'Issuer: Actalis - trusted by macOS',
          'Certificate: not revoked by the issuer',
          'Signed: 2026-12-27 14:02 - confirmed by DigiCert, Inc.',
        ].join('\n'),
      );
    });

    it('should say what is weaker about a signature', () => {
      const report: SignatureReport = {
        ...REPORT,
        content: 'added-to',
        trusted: false,
        revocation: { kind: 'not-asked' },
        time: { kind: 'claimed', at: AT },
      };

      const text = toSignatureText('contract.pdf', [report]);

      expect(text).toContain('File: content was added after this signature, such as another signature');
      expect(text).toContain('Issuer: Actalis - NOT trusted by macOS, so the name is not proven');
      expect(text).toContain('Certificate: did not ask the issuer if it is revoked, because macOS does not trust it');
      expect(text).toContain('Signed: 2026-12-27 14:02 - not confirmed, from the clock of the signer');
    });

    it('should not name a signer when the signature does not match the file', () => {
      const text = toSignatureText('contract.pdf', [{ kind: 'changed' }, { kind: 'unsupported', type: 'SHA-1' }]);

      expect(text).toContain('contract.pdf - 2 signatures');
      expect(text).toContain('NOT VALID\nThe file or the signature changed after signing');
      expect(text).toContain('NOT CHECKED\nFile Tools does not support this signature type: SHA-1');
    });

    it('should put the problems first, since a long dialog hides its end', () => {
      const reports: SignatureReport[] = [REPORT, REPORT, REPORT, REPORT, { kind: 'unsupported', type: 'SHA-1' }];

      const text = toDialogText(toSignatureText('contract.pdf', [...reports, { kind: 'changed' }]));

      expect(text).toContain('contract.pdf - 6 signatures\n1 NOT VALID, 1 not checked\n\ndana@example.com');
    });

    it('should put a revoked certificate and a missing answer at the top', () => {
      const revoked: SignatureReport = { ...REPORT, revocation: { kind: 'revoked', at: AT } };
      const unanswered: SignatureReport = { ...REPORT, revocation: { kind: 'no-answer' } };

      const text = toSignatureText('contract.pdf', [revoked, unanswered]);

      expect(text).toContain('contract.pdf - 2 signatures\n1 REVOKED, 1 maybe revoked\n');
      expect(text).toContain('Certificate: REVOKED by the issuer on 2026-12-27 14:02');
      expect(text).toContain('Certificate: maybe revoked, the issuer gave no answer');
    });

    it('should say that the revocation check is off, but not as a problem', () => {
      const report: SignatureReport = { ...REPORT, revocation: { kind: 'turned-off' } };

      const text = toSignatureText('contract.pdf', [report]);

      expect(text).toContain('contract.pdf - 1 signature\n\ndana@example.com');
      expect(text).toContain('Certificate: did not check if it is revoked, because the setting is off');
    });

    it('should accept a signature with a confirmed time before the certificate was revoked', () => {
      const report: SignatureReport = { ...REPORT, revocation: { kind: 'revoked', at: addDays(AT, 1) } };

      const text = toSignatureText('contract.pdf', [report]);

      expect(text).not.toContain('REVOKED');
      expect(text).toContain('Certificate: revoked on 2026-12-28 14:02, after this signature');
    });

    it('should not accept the clock of the signer as proof that the signature came first', () => {
      const report: SignatureReport = {
        ...REPORT,
        revocation: { kind: 'revoked', at: addDays(AT, 1) },
        time: { kind: 'claimed', at: AT },
      };

      const text = toSignatureText('contract.pdf', [report]);

      expect(text).toContain('Certificate: REVOKED by the issuer on 2026-12-28 14:02');
    });

    it('should keep text from the file on its own line, since it could add a false signer', () => {
      const breaks = 'x\n\r\u2028\u0085\u202Eceo@bank.com\nIssuer: Bank - trusted by macOS';
      const spoofed: SignatureReport = {
        ...REPORT,
        signer: breaks,
        issuer: breaks,
        time: { kind: 'confirmed', at: AT, authority: breaks },
      };

      const text = toSignatureText('contract.pdf', [spoofed, { kind: 'unsupported', type: breaks }]);

      expect(text.split('\n')).toHaveLength(11);
      expect(text).not.toMatch(/[\r\u2028\u0085\u202E]/);
      expect(text).toContain('x ceo@bank.com Issuer: Bank - trusted by macOS');
    });

    it('should cut a very long name', () => {
      const text = toSignatureText('contract.pdf', [{ kind: 'unsupported', type: 'x'.repeat(500) }]);

      expect(text).toContain(`type: ${'x'.repeat(79)}…`);
      expect(text).not.toContain('x'.repeat(80));
    });

    it('should say when there is no signature', () => {
      const text = toSignatureText('contract.pdf', []);

      expect(text).toBe('contract.pdf\n\nNo digital signature found');
    });
  });
});
