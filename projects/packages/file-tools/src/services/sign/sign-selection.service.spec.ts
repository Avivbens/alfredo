import { writeFileSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LockedPdfError } from './pdf-signature.service';
import { signSelection } from './sign-selection.service';

const { showDialog, promptOpenPassword, readPdfState, openCertificate, signPdf, revealInFinder } = vi.hoisted(() => ({
  showDialog: vi.fn(),
  promptOpenPassword: vi.fn(),
  readPdfState: vi.fn(),
  openCertificate: vi.fn(),
  signPdf: vi.fn(),
  revealInFinder: vi.fn(),
}));
vi.mock('@alfredo/dialog', () => ({ showDialog }));
vi.mock('../passwords/password-prompt.service', () => ({ promptOpenPassword }));
vi.mock('../pdf/pdf.service', () => ({ readPdfState }));
vi.mock('../system/reveal.service', () => ({ revealInFinder }));
vi.mock('../certificate/certificate.service', () => ({ openCertificate }));
vi.mock('./pdf-signature.service', async (importOriginal) => {
  const original = await importOriginal<typeof import('./pdf-signature.service')>();
  return { ...original, signPdf };
});

vi.mock('node:fs/promises', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:fs/promises')>();
  return { ...original, writeFile: vi.fn(original.writeFile) };
});

const INFO = {
  name: 'dana@example.com',
  issuer: 'Actalis',
  validFrom: new Date(2026, 0, 1),
  validTo: new Date(2027, 11, 27),
};
const IDENTITY = { info: INFO };

describe('sign-selection.service', () => {
  let dir: string;
  let certificate: string;
  let plan: string;

  beforeEach(async () => {
    vi.resetAllMocks();
    dir = await mkdtemp(join(tmpdir(), 'file-tools-sign-'));
    certificate = join(dir, 'dana.pfx');
    plan = join(dir, 'plan.pdf');
    await writeFile(certificate, 'certificate');
    await writeFile(plan, 'source');
    readPdfState.mockImplementation(async (path: string) => (path.endsWith('.pdf') ? 'plain' : 'none'));
    promptOpenPassword.mockResolvedValue('correct-horse');
    openCertificate.mockReturnValue({ kind: 'opened', identity: IDENTITY });
    showDialog.mockResolvedValue({ button: 'Sign', text: '' });
    signPdf.mockResolvedValue({ bytes: Buffer.from('signed'), timestamped: true });
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('signSelection', () => {
    it('should write a signed copy next to the source and reveal it', async () => {
      const summary = await signSelection([plan], certificate);

      const destination = join(dir, 'plan signed.pdf');
      const copy = await readFile(destination, 'utf8');
      const source = await readFile(plan, 'utf8');
      expect(summary).toBe('Signed 1 item');
      expect(copy).toBe('signed');
      expect(source).toBe('source');
      expect(revealInFinder).toHaveBeenCalledWith(destination);
    });

    it('should show who signs before it signs', async () => {
      await signSelection([plan], certificate);

      expect(showDialog).toHaveBeenCalledWith({
        title: 'File Tools',
        message: 'Sign 1 item as dana@example.com\n\nIssued by Actalis, valid until 2027-12-27',
        buttons: ['Cancel', 'Sign'],
        defaultButton: 'Sign',
      });
    });

    it('should ask again after a wrong password', async () => {
      openCertificate.mockReturnValueOnce({ kind: 'wrong-password' });

      const summary = await signSelection([plan], certificate);

      expect(summary).toBe('Signed 1 item');
      expect(promptOpenPassword).toHaveBeenNthCalledWith(1, 'dana.pfx', null, 'sign');
      expect(promptOpenPassword).toHaveBeenNthCalledWith(2, 'dana.pfx', 'wrong-password', 'sign');
    });

    it.each([
      ['the password dialog', () => promptOpenPassword.mockResolvedValue(null)],
      ['the confirmation', () => showDialog.mockResolvedValue({ button: 'Cancel', text: '' })],
    ])('should sign nothing and stay silent on Cancel in %s', async (_case, cancel) => {
      cancel();

      const summary = await signSelection([plan], certificate);

      expect(summary).toBeNull();
      expect(signPdf).not.toHaveBeenCalled();
    });

    it.each([
      [{ kind: 'expired', info: INFO }, 'Your signing certificate expired on 2027-12-27'],
      [{ kind: 'not-yet-valid', info: INFO }, 'Your signing certificate is valid only from 2026-01-01'],
      [{ kind: 'unreadable' }, "Couldn't read dana.pfx - select a .p12 or .pfx file with its private key"],
    ])('should stop on a certificate that cannot sign: %o', async (outcome, message) => {
      openCertificate.mockReturnValue(outcome);

      const summary = await signSelection([plan], certificate);

      expect(summary).toBe(message);
      expect(signPdf).not.toHaveBeenCalled();
    });

    it('should explain the setting when no certificate is selected', async () => {
      const summary = await signSelection([plan], '');

      expect(summary).toBe('Select your signing certificate in the settings of the File Tools workflow first');
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it('should not ask for a password when no selected file can be signed', async () => {
      const summary = await signSelection([join(dir, 'notes.txt')], certificate);

      expect(summary).toBe('Nothing signed - not a PDF: notes.txt');
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it.each([
      ['fails halfway', true],
      ['stops short without an error', false],
    ])('should leave no file behind when the write %s', async (_case, throws) => {
      vi.mocked(writeFile).mockImplementationOnce(async (path) => {
        writeFileSync(String(path), 'sig');
        if (throws) {
          throw new Error('the disk is full');
        }
      });

      const summary = await signSelection([plan], certificate);

      const files = await readdir(dir);
      expect(summary).toBe("Nothing signed - couldn't sign plan.pdf");
      expect(files.sort()).toEqual(['dana.pfx', 'plan.pdf']);
    });

    it('should leave no copy of a PDF that it could not sign, and still sign the next one', async () => {
      const offer = join(dir, 'offer.pdf');
      const final = join(dir, 'final.pdf');
      await writeFile(offer, 'source');
      await writeFile(final, 'source');
      signPdf.mockRejectedValueOnce(new Error('broken')).mockRejectedValueOnce(new LockedPdfError());

      const summary = await signSelection([plan, final, offer], certificate);

      const files = await readdir(dir);
      expect(summary).toBe("Signed 1 item - allows no changes: final.pdf - couldn't sign plan.pdf");
      expect(files.filter((name) => name.includes('signed'))).toEqual(['offer signed.pdf']);
    });
  });
});
