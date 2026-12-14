import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** The full path, so another `xattr` on PATH (pip installs one) cannot run in its place */
const XATTR_BIN = '/usr/bin/xattr';
const QUARANTINE_ATTRIBUTE = 'com.apple.quarantine';

export type QuarantineResult = { path: string; removed: boolean };

/** With `-r`, xattr exits 0 for an item that has no flag, so a failure here is a real one (a missing item, no permission) */
export async function removeQuarantine(path: string): Promise<QuarantineResult> {
  try {
    await execFileAsync(XATTR_BIN, ['-dr', QUARANTINE_ATTRIBUTE, path]);
    return { path, removed: true };
  } catch {
    return { path, removed: false };
  }
}
