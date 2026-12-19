import { execFile } from 'node:child_process';
import { chmod, copyFile, mkdir, rm, stat } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { promisify } from 'node:util';
import { isFile } from '../../common/is-file.util';
import { findFreePath } from '../../common/output-path.util';
import { CLEAN_FOLDER_NAME, XATTR_BIN } from '../../config/constants';
import type { CleanResult } from '../../models/clean-result.model';
import { writeCleanDocument } from './document-clean.service';

const execFileAsync = promisify(execFile);

const OWNER_WRITE = 0o200;

/** `xattr` cannot change a read-only file, and a copy keeps the mode of its source, so the owner can write during the call */
async function clearAttributes(path: string): Promise<void> {
  const { mode } = await stat(path);
  await chmod(path, mode | OWNER_WRITE);
  await execFileAsync(XATTR_BIN, ['-c', path]);
  await chmod(path, mode);
}

/**
 * macOS copies the extended attributes with the file, and ImageIO and PDFKit can add their own, so they are cleared last.
 * An image or a PDF that the script could not write clean is never copied as it is: the copy would keep its metadata.
 */
async function writeCleanCopy(source: string, destination: string): Promise<void> {
  const kind = await writeCleanDocument(source, destination);
  if (kind === 'failed') {
    throw new Error(`No clean copy of ${basename(source)}`);
  }

  if (kind === 'none') {
    await copyFile(source, destination);
  }

  await clearAttributes(destination);
}

/** A copy that still holds metadata must not stay in a folder named clean, so a failed copy is removed */
async function cleanInto(folder: string, source: string): Promise<CleanResult> {
  const destination = await findFreePath(folder, basename(source));

  try {
    await writeCleanCopy(source, destination);
    return { kind: 'cleaned', path: source };
  } catch {
    await rm(destination, { force: true });
    return { kind: 'failed', path: source };
  }
}

async function cleanOne(folder: string, source: string): Promise<CleanResult> {
  const file = await isFile(source);
  if (!file) {
    return { kind: 'skipped', path: source };
  }

  return cleanInto(folder, source);
}

/** One at a time: two selected files can share a name, and each copy must see the names taken before it */
async function cleanAll(folder: string, sources: string[]): Promise<CleanResult[]> {
  const results: CleanResult[] = [];
  for (const source of sources) {
    const result = await cleanOne(folder, source);
    results.push(result);
  }

  return results;
}

export async function writeCleanCopies(sources: string[]): Promise<{ folder: string; results: CleanResult[] }> {
  const [first = ''] = sources;
  const folder = await findFreePath(dirname(first), CLEAN_FOLDER_NAME);
  await mkdir(folder);
  const results = await cleanAll(folder, sources);
  const cleaned = results.some(({ kind }) => kind === 'cleaned');
  if (!cleaned) {
    await rm(folder, { recursive: true, force: true });
  }

  return { folder, results };
}
