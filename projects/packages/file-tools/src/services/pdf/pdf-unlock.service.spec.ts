import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decryptPdf } from './pdf-unlock.service';

const { promptOpenPassword, revealInFinder, readPdfState, writeDecryptedPdf, findFreePath, rm } = vi.hoisted(() => ({
  promptOpenPassword: vi.fn(),
  revealInFinder: vi.fn(),
  readPdfState: vi.fn(),
  writeDecryptedPdf: vi.fn(),
  findFreePath: vi.fn(),
  rm: vi.fn(),
}));
vi.mock('../passwords/password-prompt.service', () => ({ promptOpenPassword }));
vi.mock('../system/reveal.service', () => ({ revealInFinder }));
vi.mock('./pdf.service', () => ({ readPdfState, writeDecryptedPdf }));
vi.mock('node:fs/promises', () => ({ rm }));
vi.mock('../../common/output-path.util', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../common/output-path.util')>();
  return { ...actual, findFreePath };
});

const PDF = '/t/plan.pdf';
const DESTINATION = '/t/plan decrypted.pdf';

describe('pdf-unlock.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    readPdfState.mockResolvedValue('encrypted');
    findFreePath.mockResolvedValue(DESTINATION);
  });

  describe('decryptPdf', () => {
    it('should decrypt next to the source and reveal the new PDF', async () => {
      promptOpenPassword.mockResolvedValueOnce('correct-horse');
      writeDecryptedPdf.mockResolvedValueOnce('written');

      const { line } = await decryptPdf(PDF, []);

      expect(line).toBe('Decrypted plan.pdf → plan decrypted.pdf');
      expect(findFreePath).toHaveBeenCalledWith('/t', 'plan decrypted.pdf');
      expect(writeDecryptedPdf).toHaveBeenCalledWith(PDF, DESTINATION, 'correct-horse');
      expect(revealInFinder).toHaveBeenCalledWith(DESTINATION);
    });

    it('should ask again with the reason after a wrong password and after a password that only opens the file', async () => {
      promptOpenPassword
        .mockResolvedValueOnce('first-try')
        .mockResolvedValueOnce('user-pw')
        .mockResolvedValueOnce('owner-pw');
      writeDecryptedPdf
        .mockResolvedValueOnce('wrong-password')
        .mockResolvedValueOnce('owner-needed')
        .mockResolvedValueOnce('written');

      const { line } = await decryptPdf(PDF, []);

      expect(line).toBe('Decrypted plan.pdf → plan decrypted.pdf');
      expect(promptOpenPassword.mock.calls).toEqual([
        ['plan.pdf', null, 'decrypt'],
        ['plan.pdf', 'wrong-password', 'decrypt'],
        ['plan.pdf', 'owner-needed', 'decrypt'],
      ]);
    });

    it('should try the password of an earlier PDF before it asks, and report the one that fitted', async () => {
      writeDecryptedPdf.mockResolvedValueOnce('wrong-password').mockResolvedValueOnce('written');

      const report = await decryptPdf(PDF, ['other-pw', 'shared-pw']);

      expect(report).toEqual({ line: 'Decrypted plan.pdf → plan decrypted.pdf', password: 'shared-pw' });
      expect(writeDecryptedPdf.mock.calls.map(([, , password]) => password)).toEqual(['other-pw', 'shared-pw']);
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it('should stay silent and write nothing on a cancel', async () => {
      promptOpenPassword.mockResolvedValueOnce(null);

      const { line } = await decryptPdf(PDF, []);

      expect(line).toBeNull();
      expect(writeDecryptedPdf).not.toHaveBeenCalled();
      expect(revealInFinder).not.toHaveBeenCalled();
    });

    it.each([
      ['plain', 'plan.pdf is not encrypted'],
      ['none', 'Skipped plan.pdf - not a PDF'],
    ])('should not ask for a password for a %s file', async (state, expected) => {
      readPdfState.mockResolvedValueOnce(state);

      const { line } = await decryptPdf(PDF, []);

      expect(line).toBe(expected);
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it('should remove a copy that was not fully written, so no half file has a decrypted name', async () => {
      promptOpenPassword.mockResolvedValueOnce('correct-horse');
      writeDecryptedPdf.mockResolvedValueOnce('failed');

      const { line } = await decryptPdf(PDF, []);

      expect(line).toBe("Couldn't decrypt plan.pdf");
      expect(rm).toHaveBeenCalledWith(DESTINATION, { force: true });
      expect(revealInFinder).not.toHaveBeenCalled();
    });
  });
});
