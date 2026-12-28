import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Read from `sw_vers`, because the Darwin version of `os.release()` has no fixed offset from the macOS version. */
export async function getMacOsMajorVersion(): Promise<number> {
  const { stdout } = await execFileAsync('sw_vers', ['-productVersion']);
  const productVersion = stdout.trim();
  const majorVersion = Number.parseInt(productVersion, 10);

  if (Number.isNaN(majorVersion)) {
    throw new Error(`Could not read the macOS version from "${productVersion}"`);
  }

  return majorVersion;
}
