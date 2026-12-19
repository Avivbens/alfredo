import { beforeEach, describe, expect, it, vi } from 'vitest';
import { unlockZip } from './unlock.service';

const { promptOpenPassword, revealInFinder, readZipState, writeDecryptedZip, findFreePath } = vi.hoisted(() => ({
  promptOpenPassword: vi.fn(),
  revealInFinder: vi.fn(),
  readZipState: vi.fn(),
  writeDecryptedZip: vi.fn(),
  findFreePath: vi.fn(),
}));
vi.mock('../passwords/password-prompt.service', () => ({ promptOpenPassword }));
vi.mock('../system/reveal.service', () => ({ revealInFinder }));
vi.mock('./zip-decrypt.service', () => ({ readZipState, writeDecryptedZip }));
vi.mock('../../common/output-path.util', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../common/output-path.util')>();
  return { ...actual, findFreePath };
});

const ZIP = '/t/Archive.zip';
const DESTINATION = '/t/Archive decrypted.zip';

describe('unlock.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    readZipState.mockResolvedValue('encrypted');
    findFreePath.mockResolvedValue(DESTINATION);
  });

  describe('unlockZip', () => {
    it('should decrypt next to the source and reveal the new zip', async () => {
      promptOpenPassword.mockResolvedValueOnce('correct-horse');
      writeDecryptedZip.mockResolvedValueOnce('decrypted');

      const { line } = await unlockZip(ZIP, []);

      expect(line).toBe('Decrypted Archive.zip → Archive decrypted.zip');
      expect(findFreePath).toHaveBeenCalledWith('/t', 'Archive decrypted.zip');
      expect(writeDecryptedZip).toHaveBeenCalledWith(ZIP, DESTINATION, 'correct-horse');
      expect(revealInFinder).toHaveBeenCalledWith(DESTINATION);
    });

    it('should ask again after a wrong password, and say so', async () => {
      promptOpenPassword.mockResolvedValueOnce('first-try').mockResolvedValueOnce('correct-horse');
      writeDecryptedZip.mockResolvedValueOnce('wrong-password').mockResolvedValueOnce('decrypted');

      const { line } = await unlockZip(ZIP, []);

      expect(line).toBe('Decrypted Archive.zip → Archive decrypted.zip');
      expect(promptOpenPassword.mock.calls).toEqual([
        ['Archive.zip', null, 'decrypt'],
        ['Archive.zip', 'wrong-password', 'decrypt'],
      ]);
    });

    it('should try the password of an earlier zip before it asks, and report the one that fitted', async () => {
      writeDecryptedZip.mockResolvedValueOnce('wrong-password').mockResolvedValueOnce('decrypted');

      const report = await unlockZip(ZIP, ['other-pw', 'shared-pw']);

      expect(report).toEqual({ line: 'Decrypted Archive.zip → Archive decrypted.zip', password: 'shared-pw' });
      expect(writeDecryptedZip.mock.calls.map(([, , password]) => password)).toEqual(['other-pw', 'shared-pw']);
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it('should stay silent and write nothing on a cancel', async () => {
      promptOpenPassword.mockResolvedValueOnce(null);

      const { line } = await unlockZip(ZIP, []);

      expect(line).toBeNull();
      expect(writeDecryptedZip).not.toHaveBeenCalled();
      expect(revealInFinder).not.toHaveBeenCalled();
    });

    it.each([
      ['plain', 'Archive.zip is not encrypted'],
      ['unreadable', "Couldn't open Archive.zip as a zip"],
    ])('should not ask for a password when the zip is %s', async (state, expected) => {
      readZipState.mockResolvedValue(state);

      const { line } = await unlockZip(ZIP, []);

      expect(line).toBe(expected);
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });
  });
});
