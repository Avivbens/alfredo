import { execFile } from 'node:child_process';

/** The error keeps gh's stderr, because the message alone rarely says what went wrong. `GH_TOKEN` picks the account for one call and does not change the active account. */
export function runGh(gh: string, args: string[], token?: string): Promise<string> {
  const env = token ? { ...process.env, GH_TOKEN: token } : process.env;

  return new Promise((resolve, reject) => {
    execFile(gh, args, { env }, (error, stdout, stderr) => {
      if (error) {
        const failure = Object.assign(error, { stderr: String(stderr ?? '') });
        reject(failure);
        return;
      }
      resolve(String(stdout));
    });
  });
}
