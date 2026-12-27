import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckedSignature } from '../../models/signature.model';
import { readSignatureReports } from './signature-report.service';

const { readSignatures, isTrustedByMacos, readRevocation, toCertificateInfo } = vi.hoisted(() => ({
  readSignatures: vi.fn(),
  isTrustedByMacos: vi.fn(),
  readRevocation: vi.fn(),
  toCertificateInfo: vi.fn(),
}));
vi.mock('./signature-check.service', () => ({ readSignatures }));
vi.mock('../certificate/trust.service', () => ({ isTrustedByMacos }));
vi.mock('../certificate/revocation.service', () => ({ readRevocation }));
vi.mock('../../common/certificate-info.util', () => ({ toCertificateInfo }));

const OWN = [Buffer.from('own')];
const TSA = [Buffer.from('tsa')];
const CONFIRMED_AT = new Date('2026-12-27T14:02:00Z');
const CLAIMED_AT = new Date('2026-12-27T09:00:00Z');
const PDF = Buffer.from('%PDF');

const SIGNATURE: CheckedSignature = {
  kind: 'checked',
  content: 'unchanged',
  signer: {
    name: 'dana@example.com',
    issuer: 'Actalis',
    validFrom: new Date('2026-01-01'),
    validTo: new Date('2027-01-01'),
  },
  certificates: OWN,
  timestamp: { at: CONFIRMED_AT, certificates: TSA },
  claimedAt: CLAIMED_AT,
};

describe('signature-report.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    toCertificateInfo.mockReturnValue({ name: 'Timestamp Responder', issuer: 'DigiCert, Inc.' });
    isTrustedByMacos.mockResolvedValue(true);
    readRevocation.mockResolvedValue({ kind: 'not-revoked' });
  });

  describe('readSignatureReports', () => {
    it('should check the signer at the confirmed time', async () => {
      readSignatures.mockResolvedValue([SIGNATURE]);

      const reports = await readSignatureReports(PDF, true);

      expect(reports).toEqual([
        {
          kind: 'checked',
          content: 'unchanged',
          signer: 'dana@example.com',
          issuer: 'Actalis',
          trusted: true,
          revocation: { kind: 'not-revoked' },
          time: { kind: 'confirmed', at: CONFIRMED_AT, authority: 'DigiCert, Inc.' },
        },
      ]);
      expect(isTrustedByMacos).toHaveBeenCalledWith(TSA, 'timestamping', CONFIRMED_AT);
      expect(isTrustedByMacos).toHaveBeenCalledWith(OWN, 'basic', CONFIRMED_AT);
    });

    it('should not contact an issuer that macOS does not trust, since the PDF chose the address', async () => {
      readSignatures.mockResolvedValue([SIGNATURE]);
      isTrustedByMacos.mockResolvedValue(false);

      const reports = await readSignatureReports(PDF, true);

      expect(reports).toMatchObject([{ trusted: false, revocation: { kind: 'not-asked' } }]);
      expect(readRevocation).not.toHaveBeenCalled();
    });

    it('should not contact the issuer when the user turned the check off', async () => {
      readSignatures.mockResolvedValue([SIGNATURE]);

      const reports = await readSignatureReports(PDF, false);

      expect(reports).toMatchObject([{ trusted: true, revocation: { kind: 'turned-off' } }]);
      expect(readRevocation).not.toHaveBeenCalled();
    });

    it('should not confirm a time from an authority that macOS does not trust', async () => {
      readSignatures.mockResolvedValue([SIGNATURE]);
      isTrustedByMacos.mockImplementation(async (certificates: Buffer[]) => certificates !== TSA);

      const reports = await readSignatureReports(PDF, true);

      expect(reports).toMatchObject([{ trusted: true, time: { kind: 'claimed', at: CLAIMED_AT } }]);
      expect(isTrustedByMacos).toHaveBeenCalledWith(OWN, 'basic', undefined);
    });

    it('should not claim a time when the file has none', async () => {
      readSignatures.mockResolvedValue([{ ...SIGNATURE, timestamp: null, claimedAt: null }]);

      const reports = await readSignatureReports(PDF, true);

      expect(reports).toMatchObject([{ time: { kind: 'unknown' } }]);
    });

    it('should not ask macOS about a signature that is not valid', async () => {
      const signatures = [{ kind: 'changed' }, { kind: 'unsupported', type: 'SHA-1' }];
      readSignatures.mockResolvedValue(signatures);

      const reports = await readSignatureReports(PDF, true);

      expect(reports).toEqual(signatures);
      expect(isTrustedByMacos).not.toHaveBeenCalled();
    });
  });
});
