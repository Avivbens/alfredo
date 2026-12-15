import { chmod, stat } from 'node:fs/promises';

/** Execute permission for the owner, the group and others, as `chmod +x` gives */
const EXECUTE_BITS = 0o111;

export type ExecutableResult = { path: string; changed: boolean };

/** A folder is skipped: its execute bits mean "may enter", and it has them already */
export async function makeExecutable(path: string): Promise<ExecutableResult> {
  try {
    const stats = await stat(path);
    if (!stats.isFile()) {
      return { path, changed: false };
    }

    await chmod(path, stats.mode | EXECUTE_BITS);
    return { path, changed: true };
  } catch {
    return { path, changed: false };
  }
}
