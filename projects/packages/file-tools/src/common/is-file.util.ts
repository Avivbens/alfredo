import { stat } from 'node:fs/promises';

/** False for a folder and for a path that is gone, so the caller skips both the same way */
export async function isFile(path: string): Promise<boolean> {
  try {
    const stats = await stat(path);
    return stats.isFile();
  } catch {
    return false;
  }
}
