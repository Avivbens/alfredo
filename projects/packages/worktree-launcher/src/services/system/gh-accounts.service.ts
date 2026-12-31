import { GITHUB_HOST } from '../../config/constants';
import type { GhAccount, GhCredential } from '../../models/gh-auth-status.schema';
import { ghAuthStatusSchema } from '../../models/gh-auth-status.schema';
import { runGh } from './gh.service';

const AUTH_STATUS_ARGS = ['auth', 'status', '--json', 'hosts', '--show-token'];

const ACTIVE_ACCOUNT: GhCredential = {};

function byActiveFirst(a: GhAccount, b: GhAccount): number {
  return Number(b.active) - Number(a.active);
}

/** A gh without `auth status --json` fails here, so the caller keeps the active account. */
async function readGhAccounts(gh: string): Promise<GhAccount[]> {
  try {
    const output = await runGh(gh, AUTH_STATUS_ARGS);
    const { hosts } = ghAuthStatusSchema.parse(JSON.parse(output));

    return hosts[GITHUB_HOST] ?? [];
  } catch {
    return [];
  }
}

/** The active account goes first, so its failure is the one a lookup reports. */
export async function loadGhCredentials(gh: string, allAccounts: boolean): Promise<GhCredential[]> {
  if (!allAccounts) {
    return [ACTIVE_ACCOUNT];
  }
  const accounts = await readGhAccounts(gh);
  if (accounts.length === 0) {
    return [ACTIVE_ACCOUNT];
  }

  const sorted = accounts.toSorted(byActiveFirst);

  return sorted.map(({ login, token }) => ({ login, token }));
}
