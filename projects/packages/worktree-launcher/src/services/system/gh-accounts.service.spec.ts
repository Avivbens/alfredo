import { beforeEach, describe, expect, it, vi } from 'vitest';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));

vi.mock('node:child_process', () => ({ execFile }));

const GH = '/opt/homebrew/bin/gh';

/** Trimmed from a real `gh auth status --json hosts --show-token` output; logins, tokens and the enterprise host replaced. */
const AUTH_STATUS = {
  hosts: {
    'github.com': [
      {
        state: 'success',
        active: false,
        host: 'github.com',
        login: 'work-login',
        tokenSource: 'keyring',
        scopes: 'gist, read:org, repo, workflow',
        gitProtocol: 'https',
        token: 'gho_work',
      },
      {
        state: 'success',
        active: true,
        host: 'github.com',
        login: 'personal-login',
        tokenSource: 'keyring',
        scopes: 'gist, read:org, repo, workflow',
        gitProtocol: 'https',
        token: 'gho_personal',
      },
    ],
    'ghe.example.com': [
      {
        state: 'success',
        active: true,
        host: 'ghe.example.com',
        login: 'enterprise-login',
        tokenSource: 'keyring',
        scopes: 'repo',
        gitProtocol: 'https',
        token: 'gho_enterprise',
      },
    ],
  },
};

function answer(stdout: string): void {
  execFile.mockImplementation((_file, _args, _options, callback) => {
    callback(null, stdout, '');
  });
}

describe('gh-accounts.service', () => {
  beforeEach(() => {
    execFile.mockReset();
  });

  describe('loadGhCredentials', () => {
    it('should use only the active account without asking gh when all accounts is off', async () => {
      const { loadGhCredentials } = await import('./gh-accounts.service');

      const credentials = await loadGhCredentials(GH, false);

      expect(credentials).toEqual([{}]);
      expect(execFile).not.toHaveBeenCalled();
    });

    it('should list every github.com account with its token, the active account first', async () => {
      answer(JSON.stringify(AUTH_STATUS));
      const { loadGhCredentials } = await import('./gh-accounts.service');

      const credentials = await loadGhCredentials(GH, true);

      expect(credentials).toEqual([
        { login: 'personal-login', token: 'gho_personal' },
        { login: 'work-login', token: 'gho_work' },
      ]);
      expect(execFile.mock.calls[0]?.[0]).toBe(GH);
      expect(execFile.mock.calls[0]?.[1]).toEqual(['auth', 'status', '--json', 'hosts', '--show-token']);
    });

    it('should fall back to the active account when gh auth status fails, as a gh without --json does', async () => {
      execFile.mockImplementation((_file, _args, _options, callback) => {
        callback(new Error('exit 1'), '', 'unknown flag: --json');
      });
      const { loadGhCredentials } = await import('./gh-accounts.service');

      const credentials = await loadGhCredentials(GH, true);

      expect(credentials).toEqual([{}]);
    });

    it('should fall back to the active account when no github.com account is logged in', async () => {
      answer(JSON.stringify({ hosts: {} }));
      const { loadGhCredentials } = await import('./gh-accounts.service');

      const credentials = await loadGhCredentials(GH, true);

      expect(credentials).toEqual([{}]);
    });
  });
});
