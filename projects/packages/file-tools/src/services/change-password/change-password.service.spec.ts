import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPdfPassword } from '../../common/password.util';
import type { PdfState } from '../../models/pdf-lock.model';
import type { ZipState } from '../zip/zip-decrypt.service';
import { changePasswords } from './change-password.service';

const {
  promptPassword,
  promptOpenPassword,
  revealInFinder,
  readPdfState,
  verifyPdfPassword,
  writeChangedPdf,
  readZipState,
  verifyZipPassword,
  writeChangedZip,
} = vi.hoisted(() => ({
  promptPassword: vi.fn(),
  promptOpenPassword: vi.fn(),
  revealInFinder: vi.fn(),
  readPdfState: vi.fn(),
  verifyPdfPassword: vi.fn(),
  writeChangedPdf: vi.fn(),
  readZipState: vi.fn(),
  verifyZipPassword: vi.fn(),
  writeChangedZip: vi.fn(),
}));
vi.mock('../passwords/password-prompt.service', () => ({ promptPassword, promptOpenPassword }));
vi.mock('../system/reveal.service', () => ({ revealInFinder }));
vi.mock('../pdf/pdf.service', () => ({ readPdfState, verifyPdfPassword, writeChangedPdf }));
vi.mock('../zip/zip-decrypt.service', () => ({ readZipState, verifyZipPassword, writeChangedZip }));

const OLD_PASSWORD = 'old-password';
const NEW_PASSWORD = 'new-password';
const ZIP_STATES: Record<string, ZipState> = {
  'Archive.zip': 'encrypted',
  'Backup.zip': 'encrypted',
  'Plain.zip': 'plain',
};
const PDF_STATES: Record<string, PdfState> = {
  'plan.pdf': 'encrypted',
  'offer.pdf': 'encrypted',
  'plain.pdf': 'plain',
};

describe('change-password.service', () => {
  let dir: string;

  function inDir(name: string): string {
    return join(dir, name);
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    dir = await mkdtemp(join(tmpdir(), 'file-tools-change-'));
    readZipState.mockImplementation(async (path: string) => ZIP_STATES[basename(path)] ?? 'unreadable');
    readPdfState.mockImplementation(async (path: string) => PDF_STATES[basename(path)] ?? 'none');
    verifyZipPassword.mockImplementation(async (_path: string, password: string) => password === OLD_PASSWORD);
    verifyPdfPassword.mockImplementation(async (_path: string, password: string) =>
      password === OLD_PASSWORD ? 'valid' : 'wrong-password',
    );
    promptOpenPassword.mockResolvedValue(OLD_PASSWORD);
    promptPassword.mockResolvedValue({ kind: 'typed', password: NEW_PASSWORD });
    writeChangedZip.mockImplementation(async (_source: string, destination: string) => {
      await writeFile(destination, 'changed');
    });
    writeChangedPdf.mockImplementation(async (_source: string, destination: string) => {
      await writeFile(destination, 'changed');
      return true;
    });
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('changePasswords', () => {
    it('should write a zip copy with the new password next to the source and reveal it', async () => {
      const source = inDir('Archive.zip');
      const destination = inDir('Archive new password.zip');

      const summary = await changePasswords([source]);

      expect(summary).toBe('Changed the password of 1 item');
      expect(promptOpenPassword).toHaveBeenCalledWith('Archive.zip', null, 'change');
      expect(promptPassword).toHaveBeenCalledWith(1, 'Archive new password.zip', { purpose: 'change' });
      expect(writeChangedZip).toHaveBeenCalledWith(source, destination, OLD_PASSWORD, NEW_PASSWORD);
      expect(revealInFinder).toHaveBeenCalledWith(destination);
    });

    it('should write a PDF copy with the new password, within the PDF password limits', async () => {
      const source = inDir('plan.pdf');
      const destination = inDir('plan new password.pdf');

      const summary = await changePasswords([source]);

      expect(summary).toBe('Changed the password of 1 item');
      expect(promptPassword).toHaveBeenCalledWith(1, 'plan new password.pdf', {
        purpose: 'change',
        checkFormat: checkPdfPassword,
      });
      expect(writeChangedPdf).toHaveBeenCalledWith(source, destination, OLD_PASSWORD, NEW_PASSWORD);
    });

    it('should ask for the current password before the new one', async () => {
      await changePasswords([inDir('Archive.zip')]);

      const [openOrder = 0] = promptOpenPassword.mock.invocationCallOrder;
      const [newOrder = 0] = promptPassword.mock.invocationCallOrder;
      expect(openOrder).toBeLessThan(newOrder);
    });

    it('should try the current password of an earlier file before it asks, and ask once for the new one', async () => {
      const paths = [inDir('Archive.zip'), inDir('Backup.zip'), inDir('plan.pdf')];

      const summary = await changePasswords(paths);

      const written = await readdir(dir);
      expect(summary).toBe('Changed the password of 3 items');
      expect(promptOpenPassword).toHaveBeenCalledTimes(1);
      expect(promptPassword).toHaveBeenCalledTimes(1);
      expect(promptPassword).toHaveBeenCalledWith(3, 'copies with the new password', {
        purpose: 'change',
        checkFormat: checkPdfPassword,
      });
      expect(written.sort()).toEqual(['Archive new password.zip', 'Backup new password.zip', 'plan new password.pdf']);
    });

    it('should ask again with the reason after a wrong current password', async () => {
      promptOpenPassword.mockResolvedValueOnce('first-try').mockResolvedValueOnce(OLD_PASSWORD);

      const summary = await changePasswords([inDir('plan.pdf')]);

      expect(summary).toBe('Changed the password of 1 item');
      expect(promptOpenPassword.mock.calls).toEqual([
        ['plan.pdf', null, 'change'],
        ['plan.pdf', 'wrong-password', 'change'],
      ]);
    });

    it('should ask for the owner password when the password only opens the PDF', async () => {
      verifyPdfPassword.mockResolvedValueOnce('owner-needed').mockResolvedValueOnce('valid');
      promptOpenPassword.mockResolvedValueOnce('user-password').mockResolvedValueOnce(OLD_PASSWORD);

      await changePasswords([inDir('plan.pdf')]);

      expect(promptOpenPassword.mock.calls[1]).toEqual(['plan.pdf', 'owner-needed', 'change']);
      expect(writeChangedPdf).toHaveBeenCalledWith(
        inDir('plan.pdf'),
        inDir('plan new password.pdf'),
        OLD_PASSWORD,
        NEW_PASSWORD,
      );
    });

    it('should skip a file whose prompt is cancelled, with no line, and change the rest', async () => {
      verifyPdfPassword.mockResolvedValue('wrong-password');
      promptOpenPassword.mockResolvedValueOnce(OLD_PASSWORD).mockResolvedValueOnce(null);

      const summary = await changePasswords([inDir('Archive.zip'), inDir('plan.pdf')]);

      expect(summary).toBe('Changed the password of 1 item');
      expect(promptPassword).toHaveBeenCalledWith(1, 'Archive new password.zip', { purpose: 'change' });
      expect(writeChangedPdf).not.toHaveBeenCalled();
    });

    it('should stay silent and never ask for a new password when every prompt is cancelled', async () => {
      promptOpenPassword.mockResolvedValue(null);

      const summary = await changePasswords([inDir('Archive.zip'), inDir('plan.pdf')]);

      expect(summary).toBeNull();
      expect(promptPassword).not.toHaveBeenCalled();
    });

    it('should name each file it left out, without a prompt', async () => {
      const paths = [inDir('Plain.zip'), inDir('plain.pdf'), inDir('notes.txt')];

      const summary = await changePasswords(paths);

      expect(summary).toBe('Nothing changed - not encrypted: Plain.zip, plain.pdf - not a zip or PDF: notes.txt');
      expect(promptOpenPassword).not.toHaveBeenCalled();
      expect(promptPassword).not.toHaveBeenCalled();
    });

    it('should write nothing when the new password is cancelled', async () => {
      promptPassword.mockResolvedValueOnce({ kind: 'cancelled' });

      const summary = await changePasswords([inDir('Archive.zip')]);

      expect(summary).toBeNull();
      expect(writeChangedZip).not.toHaveBeenCalled();
      expect(revealInFinder).not.toHaveBeenCalled();
    });

    it('should remove a PDF copy that failed, so no file carries the new name without the new password', async () => {
      writeChangedPdf.mockImplementationOnce(async (_source: string, destination: string) => {
        await writeFile(destination, 'half written');
        return false;
      });

      const summary = await changePasswords([inDir('plan.pdf')]);

      const left = await readdir(dir);
      expect(summary).toBe("Nothing changed - couldn't change plan.pdf");
      expect(left).toEqual([]);
      expect(revealInFinder).not.toHaveBeenCalled();
    });

    it('should pass on the error of a zip copy, so the notification can say what went wrong', async () => {
      writeChangedZip.mockRejectedValueOnce(new Error('ENOSPC: no space left on device'));

      const changing = changePasswords([inDir('Archive.zip')]);

      await expect(changing).rejects.toThrow('ENOSPC');
    });

    it('should not overwrite a copy that is already there', async () => {
      await writeFile(inDir('Archive new password.zip'), 'older copy');

      await changePasswords([inDir('Archive.zip')]);

      expect(writeChangedZip).toHaveBeenCalledWith(
        inDir('Archive.zip'),
        inDir('Archive new password 2.zip'),
        OLD_PASSWORD,
        NEW_PASSWORD,
      );
    });
  });
});
