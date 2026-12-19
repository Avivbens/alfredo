import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decryptSelection, writeWithPasswords } from './password-retry.service';
import type { DecryptReport, WriteAttempt } from './password-retry.service';

const { promptOpenPassword } = vi.hoisted(() => ({ promptOpenPassword: vi.fn() }));
vi.mock('./password-prompt.service', () => ({ promptOpenPassword }));

function writeThatAccepts(correct: string): (password: string) => Promise<WriteAttempt> {
  return vi.fn(async (password: string) => (password === correct ? 'written' : 'wrong-password'));
}

describe('password-retry.service', () => {
  beforeEach(() => {
    promptOpenPassword.mockReset();
  });

  describe('writeWithPasswords', () => {
    it('should use a password that opened an earlier file, without a prompt', async () => {
      const write = writeThatAccepts('shared-pw');

      const end = await writeWithPasswords('b.pdf', ['other-pw', 'shared-pw'], write);

      expect(end).toEqual({ kind: 'written', password: 'shared-pw' });
      expect(promptOpenPassword).not.toHaveBeenCalled();
    });

    it('should ask without a wrong-password line when no earlier password fits, because the user typed nothing wrong', async () => {
      promptOpenPassword.mockResolvedValueOnce('own-pw');
      const write = writeThatAccepts('own-pw');

      const end = await writeWithPasswords('b.pdf', ['shared-pw'], write);

      expect(end).toEqual({ kind: 'written', password: 'own-pw' });
      expect(promptOpenPassword.mock.calls).toEqual([['b.pdf', null, 'decrypt']]);
    });

    it('should ask again with the reason until the password fits', async () => {
      promptOpenPassword
        .mockResolvedValueOnce('first-try')
        .mockResolvedValueOnce('user-pw')
        .mockResolvedValueOnce('own-pw');
      const write = vi
        .fn<(password: string) => Promise<WriteAttempt>>()
        .mockResolvedValueOnce('wrong-password')
        .mockResolvedValueOnce('owner-needed')
        .mockResolvedValueOnce('written');

      const end = await writeWithPasswords('b.pdf', [], write);

      expect(end).toEqual({ kind: 'written', password: 'own-pw' });
      expect(promptOpenPassword.mock.calls).toEqual([
        ['b.pdf', null, 'decrypt'],
        ['b.pdf', 'wrong-password', 'decrypt'],
        ['b.pdf', 'owner-needed', 'decrypt'],
      ]);
    });

    it('should stop on Cancel and write nothing', async () => {
      promptOpenPassword.mockResolvedValueOnce(null);
      const write = vi.fn<(password: string) => Promise<WriteAttempt>>();

      const end = await writeWithPasswords('b.pdf', [], write);

      expect(end).toEqual({ kind: 'cancelled' });
      expect(write).not.toHaveBeenCalled();
    });

    it('should not ask again after a write that failed with the correct password', async () => {
      promptOpenPassword.mockResolvedValueOnce('own-pw');
      const write = vi.fn<(password: string) => Promise<WriteAttempt>>().mockResolvedValueOnce('failed');

      const end = await writeWithPasswords('b.pdf', [], write);

      expect(end).toEqual({ kind: 'failed' });
      expect(promptOpenPassword).toHaveBeenCalledTimes(1);
    });

    it('should hand the purpose of the action to the prompt', async () => {
      promptOpenPassword.mockResolvedValueOnce('old-pw');
      const write = writeThatAccepts('old-pw');

      await writeWithPasswords('b.pdf', [], write, 'change');

      expect(promptOpenPassword.mock.calls).toEqual([['b.pdf', null, 'change']]);
    });
  });

  describe('decryptSelection', () => {
    it('should hand each file the passwords of the files before it, newest first and each one once', async () => {
      const seen: string[][] = [];
      const passwords: Record<string, string | null> = { a: 'pw-1', b: 'pw-2', c: 'pw-1', d: null };
      const decryptOne = async (path: string, knownPasswords: readonly string[]): Promise<DecryptReport> => {
        seen.push([...knownPasswords]);
        return { line: `done ${path}`, password: passwords[path] ?? null };
      };

      const lines = await decryptSelection(['a', 'b', 'c', 'd', 'e'], decryptOne);

      expect(seen).toEqual([[], ['pw-1'], ['pw-2', 'pw-1'], ['pw-2', 'pw-1'], ['pw-2', 'pw-1']]);
      expect(lines).toEqual(['done a', 'done b', 'done c', 'done d', 'done e']);
    });

    it('should leave out the line of a file that the user cancelled', async () => {
      const decryptOne = async (path: string): Promise<DecryptReport> => ({
        line: path === 'b' ? null : `done ${path}`,
        password: null,
      });

      const lines = await decryptSelection(['a', 'b'], decryptOne);

      expect(lines).toEqual(['done a']);
    });
  });
});
