import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { SECURITY_BIN } from '../../config/constants';

const execFileAsync = promisify(execFile);

type TrustPolicy = 'basic' | 'timestamping';

/** `security` reads the date in GMT */
function toDateArgs(at: Date | undefined): string[] {
  if (!at) {
    return [];
  }

  const [day = '', time = ''] = at.toISOString().split('T');
  return ['-d', `${day}-${time.slice(0, 8)}`];
}

async function writeCertificates(dir: string, certificates: Buffer[]): Promise<string[]> {
  const paths = certificates.map((_certificate, index) => join(dir, `${index}.cer`));
  await Promise.all(certificates.map((certificate, index) => writeFile(paths[index] ?? '', certificate)));

  return paths;
}

async function runCheck(args: string[]): Promise<boolean> {
  try {
    await execFileAsync(SECURITY_BIN, args);
    return true;
  } catch {
    return false;
  }
}

/**
 * Asks macOS if the certificates lead to an authority it trusts, now or at the given time.
 * `-L` keeps the check offline: a certificate can name any address for its issuer, so a PDF could otherwise make this Mac call it.
 */
export async function isTrustedByMacos(certificates: Buffer[], policy: TrustPolicy, at?: Date): Promise<boolean> {
  const dir = await mkdtemp(join(tmpdir(), 'file-tools-trust-'));

  try {
    const paths = await writeCertificates(dir, certificates);
    const certificateArgs = paths.flatMap((path) => ['-c', path]);
    const dateArgs = toDateArgs(at);

    return await runCheck(['verify-cert', '-L', '-p', policy, ...dateArgs, ...certificateArgs]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
