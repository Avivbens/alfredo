import { promptOpenPassword } from './password-prompt.service';
import type { OpenIssue, OpenPurpose } from './password-prompt.service';

export type WriteAttempt = 'written' | OpenIssue | 'failed';

export type WriteEnd = { kind: 'written'; password: string } | { kind: 'cancelled' } | { kind: 'failed' };

/** `line` is the notification line of the file, and `password` is the one that decrypted it. Each is null when there is none */
export interface DecryptReport {
  line: string | null;
  password: string | null;
}

type WriteWith = (password: string) => Promise<WriteAttempt>;
type DecryptOne = (path: string, knownPasswords: readonly string[]) => Promise<DecryptReport>;

async function writeWithKnown(knownPasswords: readonly string[], write: WriteWith): Promise<string | null> {
  for (const password of knownPasswords) {
    const attempt = await write(password);
    if (attempt === 'written') {
      return password;
    }
  }

  return null;
}

async function writeWithPrompt(
  fileName: string,
  issue: OpenIssue | null,
  write: WriteWith,
  purpose: OpenPurpose,
): Promise<WriteEnd> {
  const password = await promptOpenPassword(fileName, issue, purpose);
  if (password === null) {
    return { kind: 'cancelled' };
  }

  const attempt = await write(password);
  if (attempt === 'written') {
    return { kind: 'written', password };
  }

  if (attempt === 'failed') {
    return { kind: 'failed' };
  }

  return writeWithPrompt(fileName, attempt, write, purpose);
}

/** Files that are selected together often share a password, so the ones that worked are tried before the prompt */
export async function writeWithPasswords(
  fileName: string,
  knownPasswords: readonly string[],
  write: WriteWith,
  purpose: OpenPurpose = 'decrypt',
): Promise<WriteEnd> {
  const password = await writeWithKnown(knownPasswords, write);
  if (password !== null) {
    return { kind: 'written', password };
  }

  return writeWithPrompt(fileName, null, write, purpose);
}

/** The passwords stay in memory for this run only. The newest goes first, because it is the most probable for the next file */
export function rememberPassword(knownPasswords: string[], password: string): void {
  if (!knownPasswords.includes(password)) {
    knownPasswords.unshift(password);
  }
}

export async function decryptSelection(paths: string[], decryptOne: DecryptOne): Promise<string[]> {
  const knownPasswords: string[] = [];
  const lines: string[] = [];
  for (const path of paths) {
    const { line, password } = await decryptOne(path, knownPasswords);
    if (password !== null) {
      rememberPassword(knownPasswords, password);
    }

    if (line !== null) {
      lines.push(line);
    }
  }

  return lines;
}
