import { createWriteStream, openAsBlob } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { Writable } from 'node:stream';
import { BlobReader, ERR_INVALID_PASSWORD, ZipReader, ZipWriter, configure } from '@zip.js/zip.js';
import type { Entry, FileEntry } from '@zip.js/zip.js';
import { toPartialPath } from '../common/output-path.util';
import { needsZip64 } from '../common/zip64.util';
import { CONTENTS_NAME } from '../config/constants';

export type ZipState = 'encrypted' | 'plain' | 'unreadable';
export type DecryptOutcome = 'decrypted' | 'wrong-password';

configure({ useWebWorkers: false });

async function openReader(path: string): Promise<ZipReader<unknown>> {
  const blob = await openAsBlob(path);
  const source = new BlobReader(blob);

  return new ZipReader(source);
}

function isFileEntry(entry: Entry): entry is FileEntry {
  return !entry.directory;
}

export async function readZipState(path: string): Promise<ZipState> {
  try {
    const reader = await openReader(path);
    const entries = await reader.getEntries();
    await reader.close();
    const encrypted = entries.some((entry) => entry.encrypted);

    return encrypted ? 'encrypted' : 'plain';
  } catch {
    return 'unreadable';
  }
}

async function isPasswordValid(entries: Entry[], password: string): Promise<boolean> {
  const locked = entries.filter(isFileEntry).find((entry) => entry.encrypted);
  if (!locked) {
    return true;
  }

  try {
    const sink = new WritableStream<Uint8Array>();
    await locked.getData(sink, { password, checkPasswordOnly: true });

    return true;
  } catch (error) {
    if (error instanceof Error && error.message === ERR_INVALID_PASSWORD) {
      return false;
    }

    throw error;
  }
}

/** The zip that the Hide file names setting writes: one encrypted entry that is itself the plain zip */
function findHiddenContents(entries: Entry[]): FileEntry | null {
  const [only] = entries;
  if (entries.length !== 1 || !only || !isFileEntry(only)) {
    return null;
  }

  const wrapped = only.filename === CONTENTS_NAME && only.encrypted;
  return wrapped ? only : null;
}

/** The decrypted bytes stream straight into the new entry, so no plain file touches the disk outside the output zip */
async function copyEntry(writer: ZipWriter<unknown>, entry: Entry, password: string): Promise<void> {
  const metadata = { lastModDate: entry.lastModDate, unixMode: entry.unixMode };
  if (!isFileEntry(entry)) {
    await writer.add(entry.filename, undefined, { directory: true, ...metadata });
    return;
  }

  const pipe = new TransformStream<Uint8Array, Uint8Array>();
  const zip64 = needsZip64(entry.uncompressedSize);
  const reading = entry.getData(pipe.writable, { password });
  const adding = writer.add(entry.filename, pipe.readable, { zip64, ...metadata });
  await Promise.all([reading, adding]);
}

async function copyEntries(writable: WritableStream<Uint8Array>, entries: Entry[], password: string): Promise<void> {
  const writer = new ZipWriter(writable);

  for (const entry of entries) {
    await copyEntry(writer, entry, password);
  }

  await writer.close();
}

async function writePlainZip(entries: Entry[], path: string, password: string): Promise<void> {
  const file = createWriteStream(path);
  const writable = Writable.toWeb(file);
  const hiddenContents = findHiddenContents(entries);

  try {
    if (hiddenContents) {
      await hiddenContents.getData(writable, { password });
    } else {
      await copyEntries(writable, entries, password);
    }
  } catch (error) {
    file.destroy();
    throw error;
  }
}

async function writeToDestination(entries: Entry[], destination: string, password: string): Promise<void> {
  const partial = toPartialPath(destination);

  try {
    await writePlainZip(entries, partial, password);
    await rename(partial, destination);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

export async function writeDecryptedZip(
  source: string,
  destination: string,
  password: string,
): Promise<DecryptOutcome> {
  const reader = await openReader(source);

  try {
    const entries = await reader.getEntries();
    const valid = await isPasswordValid(entries, password);
    if (!valid) {
      return 'wrong-password';
    }

    await writeToDestination(entries, destination, password);
    return 'decrypted';
  } finally {
    await reader.close();
  }
}
