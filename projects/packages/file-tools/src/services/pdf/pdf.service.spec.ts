import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  READ_PDF_STATE_SCRIPT,
  toChangePdfPasswordScript,
  toCheckPdfPasswordScript,
  toDecryptPdfScript,
  toEncryptPdfScript,
} from './pdf.script';
import { readPdfState, verifyPdfPassword, writeChangedPdf, writeDecryptedPdf, writeEncryptedPdf } from './pdf.service';

/** Mocked because CI runs on Linux, which has no osascript */
const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

describe('pdf.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('the scripts', () => {
    it.each([
      ['READ_PDF_STATE_SCRIPT', READ_PDF_STATE_SCRIPT],
      ['toEncryptPdfScript', toEncryptPdfScript('quote " and \\ slash')],
      ['toDecryptPdfScript', toDecryptPdfScript('quote " and \\ slash')],
      ['toCheckPdfPasswordScript', toCheckPdfPasswordScript('quote " and \\ slash')],
      ['toChangePdfPasswordScript', toChangePdfPasswordScript('quote " and \\ slash', 'new " and \\ slash')],
    ])('should make %s source that a JavaScript engine can parse', (_name, script) => {
      expect(() => new Function(script)).not.toThrow();
    });
  });

  describe('readPdfState', () => {
    it('should hand the path to the script as an argument', async () => {
      runAppleScript.mockResolvedValueOnce('encrypted');

      const state = await readPdfState('/t/it"s.pdf');

      expect(state).toBe('encrypted');
      expect(runAppleScript).toHaveBeenCalledWith(READ_PDF_STATE_SCRIPT, {
        language: 'JavaScript',
        args: ['/t/it"s.pdf'],
      });
    });

    it('should reject an answer of an unknown state', async () => {
      runAppleScript.mockResolvedValueOnce('maybe');

      const reading = readPdfState('/t/plan.pdf');

      await expect(reading).rejects.toThrow();
    });
  });

  describe('writeEncryptedPdf', () => {
    it('should keep the password off the command line, where other users of the Mac can read it', async () => {
      runAppleScript.mockResolvedValueOnce('written');

      const written = await writeEncryptedPdf('/t/plan.pdf', '/t/plan encrypted.pdf', 'correct-horse');

      const [script, options] = runAppleScript.mock.calls[0] ?? [];
      expect(written).toBe(true);
      expect(script).toBe(toEncryptPdfScript('correct-horse'));
      expect(script).toContain('"correct-horse"');
      expect(options).toEqual({ language: 'JavaScript', args: ['/t/plan.pdf', '/t/plan encrypted.pdf'] });
    });

    it.each(['failed', ''])('should report no copy when the script prints "%s"', async (answer) => {
      runAppleScript.mockResolvedValueOnce(answer);

      const written = await writeEncryptedPdf('/t/plan.pdf', '/t/plan encrypted.pdf', 'correct-horse');

      expect(written).toBe(false);
    });

    it('should report no copy when the script could not run', async () => {
      runAppleScript.mockRejectedValueOnce(new Error('osascript: killed'));

      const written = await writeEncryptedPdf('/t/plan.pdf', '/t/plan encrypted.pdf', 'correct-horse');

      expect(written).toBe(false);
    });
  });

  describe('writeDecryptedPdf', () => {
    it('should keep the password off the command line and pass on the outcome', async () => {
      runAppleScript.mockResolvedValueOnce('owner-needed');

      const outcome = await writeDecryptedPdf('/t/plan.pdf', '/t/plan decrypted.pdf', 'correct-horse');

      const [script, options] = runAppleScript.mock.calls[0] ?? [];
      expect(outcome).toBe('owner-needed');
      expect(script).toBe(toDecryptPdfScript('correct-horse'));
      expect(script).toContain('"correct-horse"');
      expect(options).toEqual({ language: 'JavaScript', args: ['/t/plan.pdf', '/t/plan decrypted.pdf'] });
    });

    it('should report a failure for an answer it does not know, never a written copy', async () => {
      runAppleScript.mockResolvedValueOnce('');

      const outcome = await writeDecryptedPdf('/t/plan.pdf', '/t/plan decrypted.pdf', 'correct-horse');

      expect(outcome).toBe('failed');
    });

    it('should report a failure when the script could not run', async () => {
      runAppleScript.mockRejectedValueOnce(new Error('osascript: killed'));

      const outcome = await writeDecryptedPdf('/t/plan.pdf', '/t/plan decrypted.pdf', 'correct-horse');

      expect(outcome).toBe('failed');
    });
  });

  describe('verifyPdfPassword', () => {
    it('should keep the password off the command line and pass on the answer', async () => {
      runAppleScript.mockResolvedValueOnce('owner-needed');

      const check = await verifyPdfPassword('/t/plan.pdf', 'correct-horse');

      const [script, options] = runAppleScript.mock.calls[0] ?? [];
      expect(check).toBe('owner-needed');
      expect(script).toBe(toCheckPdfPasswordScript('correct-horse'));
      expect(script).toContain('"correct-horse"');
      expect(options).toEqual({ language: 'JavaScript', args: ['/t/plan.pdf'] });
    });

    it('should report a failure for an answer it does not know, never a valid password', async () => {
      runAppleScript.mockResolvedValueOnce('');

      const check = await verifyPdfPassword('/t/plan.pdf', 'correct-horse');

      expect(check).toBe('failed');
    });

    it('should report a failure when the script could not run', async () => {
      runAppleScript.mockRejectedValueOnce(new Error('osascript: killed'));

      const check = await verifyPdfPassword('/t/plan.pdf', 'correct-horse');

      expect(check).toBe('failed');
    });
  });

  describe('writeChangedPdf', () => {
    it('should keep both passwords off the command line', async () => {
      runAppleScript.mockResolvedValueOnce('written');

      const written = await writeChangedPdf(
        '/t/plan.pdf',
        '/t/plan new password.pdf',
        'correct-horse',
        'battery-staple',
      );

      const [script, options] = runAppleScript.mock.calls[0] ?? [];
      expect(written).toBe(true);
      expect(script).toBe(toChangePdfPasswordScript('correct-horse', 'battery-staple'));
      expect(script).toContain('"correct-horse"');
      expect(script).toContain('"battery-staple"');
      expect(options).toEqual({ language: 'JavaScript', args: ['/t/plan.pdf', '/t/plan new password.pdf'] });
    });

    it.each(['failed', 'wrong-password', 'owner-needed', ''])(
      'should report no copy when the script prints "%s"',
      async (answer) => {
        runAppleScript.mockResolvedValueOnce(answer);

        const written = await writeChangedPdf(
          '/t/plan.pdf',
          '/t/plan new password.pdf',
          'correct-horse',
          'battery-staple',
        );

        expect(written).toBe(false);
      },
    );

    it('should report no copy when the script could not run', async () => {
      runAppleScript.mockRejectedValueOnce(new Error('osascript: killed'));

      const written = await writeChangedPdf(
        '/t/plan.pdf',
        '/t/plan new password.pdf',
        'correct-horse',
        'battery-staple',
      );

      expect(written).toBe(false);
    });
  });
});
