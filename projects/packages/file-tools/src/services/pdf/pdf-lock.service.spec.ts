import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPdfPassword } from '../../common/password.util';
import type { PdfState } from '../../models/pdf-lock.model';
import { encryptPdfs } from './pdf-lock.service';

const { promptPassword, revealInFinder, readPdfState, writeEncryptedPdf } = vi.hoisted(() => ({
  promptPassword: vi.fn(),
  revealInFinder: vi.fn(),
  readPdfState: vi.fn(),
  writeEncryptedPdf: vi.fn(),
}));
vi.mock('../passwords/password-prompt.service', () => ({ promptPassword }));
vi.mock('../system/reveal.service', () => ({ revealInFinder }));
vi.mock('./pdf.service', () => ({ readPdfState, writeEncryptedPdf }));

const STATES: Record<string, PdfState> = { 'plan.pdf': 'plain', 'offer.pdf': 'plain', 'locked.pdf': 'encrypted' };

describe('pdf-lock.service', () => {
  let dir: string;

  beforeEach(async () => {
    vi.resetAllMocks();
    dir = await mkdtemp(join(tmpdir(), 'file-tools-pdf-'));
    readPdfState.mockImplementation(async (path: string) => {
      const name = path.slice(dir.length + 1);
      return STATES[name] ?? 'none';
    });
    promptPassword.mockResolvedValue({ kind: 'typed', password: 'correct-horse' });
    writeEncryptedPdf.mockImplementation(async (_source: string, destination: string) => {
      await writeFile(destination, 'encrypted');
      return true;
    });
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('encryptPdfs', () => {
    it('should write the copy next to the source and reveal it', async () => {
      const source = join(dir, 'plan.pdf');

      const summary = await encryptPdfs([source]);

      expect(summary).toBe('Encrypted 1 item');
      expect(promptPassword).toHaveBeenCalledWith(1, 'plan encrypted.pdf', { checkFormat: checkPdfPassword });
      expect(writeEncryptedPdf).toHaveBeenCalledWith(source, join(dir, 'plan encrypted.pdf'), 'correct-horse');
      expect(revealInFinder).toHaveBeenCalledWith(join(dir, 'plan encrypted.pdf'));
    });

    it('should ask for one password for the whole selection', async () => {
      const sources = [join(dir, 'plan.pdf'), join(dir, 'offer.pdf')];

      const summary = await encryptPdfs(sources);

      const copies = await readdir(dir);
      expect(summary).toBe('Encrypted 2 items');
      expect(promptPassword).toHaveBeenCalledTimes(1);
      expect(promptPassword).toHaveBeenCalledWith(2, 'encrypted PDFs', { checkFormat: checkPdfPassword });
      expect(copies.sort()).toEqual(['offer encrypted.pdf', 'plan encrypted.pdf']);
    });

    it('should leave out a file that is not a PDF and a PDF that is encrypted already, and name them', async () => {
      const sources = [join(dir, 'notes.txt'), join(dir, 'plan.pdf'), join(dir, 'locked.pdf')];

      const summary = await encryptPdfs(sources);

      expect(summary).toBe('Encrypted 1 item - not a PDF: notes.txt - already encrypted: locked.pdf');
      expect(writeEncryptedPdf).toHaveBeenCalledTimes(1);
    });

    it('should not ask for a password when no selected file can be encrypted', async () => {
      const summary = await encryptPdfs([join(dir, 'notes.txt')]);

      expect(summary).toBe('Nothing encrypted - not a PDF: notes.txt');
      expect(promptPassword).not.toHaveBeenCalled();
    });

    it('should write nothing and stay silent on Cancel', async () => {
      promptPassword.mockResolvedValueOnce({ kind: 'cancelled' });

      const summary = await encryptPdfs([join(dir, 'plan.pdf')]);

      expect(summary).toBeNull();
      expect(writeEncryptedPdf).not.toHaveBeenCalled();
    });

    it('should remove a copy that was not fully written, so no half file has an encrypted name', async () => {
      writeEncryptedPdf.mockImplementationOnce(async (_source: string, destination: string) => {
        await writeFile(destination, 'half');
        return false;
      });

      const summary = await encryptPdfs([join(dir, 'plan.pdf')]);

      const left = await readdir(dir);
      expect(summary).toBe("Nothing encrypted - couldn't encrypt plan.pdf");
      expect(left).toEqual([]);
      expect(revealInFinder).not.toHaveBeenCalled();
    });
  });
});
