import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showSignatures } from './signature-dialog.service';

const { showDialog, copyToClipboard, readPdfState, readSignatureReports } = vi.hoisted(() => ({
  showDialog: vi.fn(),
  copyToClipboard: vi.fn(),
  readPdfState: vi.fn(),
  readSignatureReports: vi.fn(),
}));
vi.mock('@alfredo/dialog', () => ({ showDialog }));
vi.mock('@alfredo/clipboard', () => ({ copyToClipboard }));
vi.mock('../pdf/pdf.service', () => ({ readPdfState }));
vi.mock('./signature-report.service', () => ({ readSignatureReports }));

const NO_SIGNATURE = 'plan.pdf\n\nNo digital signature found';

describe('signature-dialog.service', () => {
  let dir: string;
  let plan: string;

  beforeEach(async () => {
    vi.resetAllMocks();
    dir = await mkdtemp(join(tmpdir(), 'file-tools-signatures-'));
    plan = join(dir, 'plan.pdf');
    await writeFile(plan, '%PDF');
    readPdfState.mockResolvedValue('plain');
    readSignatureReports.mockResolvedValue([]);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('showSignatures', () => {
    it('should show the result and stay silent on Close', async () => {
      showDialog.mockResolvedValueOnce({ button: 'Close', text: '' });

      const line = await showSignatures(plan, true);

      expect(line).toBeNull();
      expect(showDialog.mock.calls[0]?.[0]).toMatchObject({ message: NO_SIGNATURE, buttons: ['Copy', 'Close'] });
    });

    it.each([true, false])('should pass on the choice %s for the revocation check', async (checksRevocation) => {
      showDialog.mockResolvedValueOnce({ button: 'Close', text: '' });

      await showSignatures(plan, checksRevocation);

      expect(readSignatureReports).toHaveBeenCalledWith(expect.any(Buffer), checksRevocation);
    });

    it('should copy the result on Copy', async () => {
      showDialog.mockResolvedValueOnce({ button: 'Copy', text: '' });

      const line = await showSignatures(plan, true);

      expect(line).toBe('Copied the signatures of plan.pdf');
      expect(copyToClipboard).toHaveBeenCalledWith(NO_SIGNATURE);
    });

    it.each([
      ['none', 'Skipped plan.pdf - not a PDF'],
      ['encrypted', 'Skipped plan.pdf - decrypt it first'],
    ])('should skip a file in the state %s', async (state, message) => {
      readPdfState.mockResolvedValue(state);

      const line = await showSignatures(plan, true);

      expect(line).toBe(message);
      expect(showDialog).not.toHaveBeenCalled();
    });

    it('should give a failure as the line of its file, so the next file still gets its dialog', async () => {
      readSignatureReports.mockRejectedValueOnce(new Error('the PDF is damaged'));

      const line = await showSignatures(plan, true);

      expect(line).toBe("Couldn't check the signatures of plan.pdf - the PDF is damaged");
    });
  });
});
