import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isTrustedByMacos } from './trust.service';

/** Mocked because CI runs on Linux, which has no `security` */
const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('node:child_process', () => ({ execFile }));

type ExecCallback = (error: Error | null, stdout: string, stderr: string) => void;

const OWN = Buffer.from('own certificate');
const ISSUER = Buffer.from('issuer certificate');

describe('trust.service', () => {
  let shownFiles: string[];

  function finishWith(error: Error | null): void {
    execFile.mockImplementation((_file: string, args: string[], callback: ExecCallback) => {
      const paths = args.filter((_arg, index) => args[index - 1] === '-c');
      shownFiles = paths.map((path) => readFileSync(path, 'utf8'));
      callback(error, '', '');
    });
  }

  beforeEach(() => {
    execFile.mockReset();
    shownFiles = [];
  });

  describe('isTrustedByMacos', () => {
    it('should ask the system about the certificate of the signer first, then its issuers', async () => {
      finishWith(null);

      const trusted = await isTrustedByMacos([OWN, ISSUER], 'basic');

      const [file, args] = execFile.mock.calls[0] ?? [];
      expect(trusted).toBe(true);
      expect(file).toBe('/usr/bin/security');
      expect(args.slice(0, 4)).toEqual(['verify-cert', '-L', '-p', 'basic']);
      expect(shownFiles).toEqual([OWN.toString(), ISSUER.toString()]);
    });

    it('should ask about the time of the signature, so an old signature outlives its certificate', async () => {
      finishWith(null);

      await isTrustedByMacos([OWN], 'basic', new Date('2026-12-27T14:02:05Z'));

      expect(execFile.mock.calls[0]?.[1]).toEqual(expect.arrayContaining(['-d', '2026-12-27-14:02:05']));
    });

    it('should not trust a certificate that the system refuses', async () => {
      finishWith(new Error('CSSMERR_TP_NOT_TRUSTED'));

      const trusted = await isTrustedByMacos([OWN], 'basic');

      expect(trusted).toBe(false);
    });
  });
});
