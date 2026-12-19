import { createWriteStream, openAsBlob } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { Writable } from 'node:stream';
import { BlobReader, ERR_INVALID_PASSWORD, ZipReader, ZipWriter, configure } from '@zip.js/zip.js';
import type { Entry, FileEntry } from '@zip.js/zip.js';
import { toPartialPath } from '../../common/output-path.util';
import { needsZip64 } from '../../common/zip64.util';
import { CONTENTS_NAME } from '../../config/constants';
import { toEncryption } from './zip-writer.service';
import type { EntryEncryption } from './zip-writer.service';

export type ZipState = 'encrypted' | 'plain' | 'unreadable';
export type DecryptOutcome = 'decrypted' | 'wrong-password';

type FillZip = (writable: WritableStream<Uint8Array>) => Promise<void>;
type CopyEntry = (writer: ZipWriter<unknown>, entry: Entry) => Promise<void>;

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
async function copyEntry(
  writer: ZipWriter<unknown>,
  entry: Entry,
  password: string,
  encryption: EntryEncryption,
): Promise<void> {
  const metadata = { lastModDate: entry.lastModDate, unixMode: entry.unixMode };
  if (!isFileEntry(entry)) {
    await writer.add(entry.filename, undefined, { directory: true, ...metadata });
    return;
  }

  const pipe = new TransformStream<Uint8Array, Uint8Array>();
  const zip64 = needsZip64(entry.uncompressedSize);
  const reading = entry.getData(pipe.writable, { password });
  const adding = writer.add(entry.filename, pipe.readable, { ...encryption, zip64, ...metadata });
  await Promise.all([reading, adding]);
}

/**
 * AES checks its authentication code on the compressed bytes, so they move across as they are and only the key changes.
 * ZipCrypto has only the CRC-32 of the content, which needs a full inflate to check, so its entries are copied in full.
 */
async function rekeyEntry(
  writer: ZipWriter<unknown>,
  entry: Entry,
  oldPassword: string,
  encryption: EntryEncryption,
): Promise<void> {
  if (!isFileEntry(entry) || entry.zipCrypto) {
    await copyEntry(writer, entry, oldPassword, encryption);
    return;
  }

  const pipe = new TransformStream<Uint8Array, Uint8Array>();
  const zip64 = needsZip64(entry.uncompressedSize);
  const reading = entry.getData(pipe.writable, { password: oldPassword, passThrough: 'compressed' });
  const adding = writer.add(entry.filename, pipe.readable, { ...encryption, passThrough: 'compressed', entry, zip64 });
  await Promise.all([reading, adding]);
}

async function copyEntries(writable: WritableStream<Uint8Array>, entries: Entry[], copy: CopyEntry): Promise<void> {
  const writer = new ZipWriter(writable);

  for (const entry of entries) {
    await copy(writer, entry);
  }

  await writer.close();
}

async function fillPlainZip(writable: WritableStream<Uint8Array>, entries: Entry[], password: string): Promise<void> {
  const hiddenContents = findHiddenContents(entries);
  if (hiddenContents) {
    await hiddenContents.getData(writable, { password });
    return;
  }

  await copyEntries(writable, entries, (writer, entry) => copyEntry(writer, entry, password, {}));
}

async function writeZipFile(path: string, fill: FillZip): Promise<void> {
  const file = createWriteStream(path);
  const writable = Writable.toWeb(file);

  try {
    await fill(writable);
  } catch (error) {
    file.destroy();
    throw error;
  }
}

async function writeToDestination(destination: string, fill: FillZip): Promise<void> {
  const partial = toPartialPath(destination);

  try {
    await writeZipFile(partial, fill);
    await rename(partial, destination);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

export async function verifyZipPassword(path: string, password: string): Promise<boolean> {
  const reader = await openReader(path);

  try {
    const entries = await reader.getEntries();
    return await isPasswordValid(entries, password);
  } finally {
    await reader.close();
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

    await writeToDestination(destination, (writable) => fillPlainZip(writable, entries, password));
    return 'decrypted';
  } finally {
    await reader.close();
  }
}

/**
 * A hidden-names zip keeps its form, since its one `Contents.zip` entry is copied like any other.
 * It throws when the old password does not open the zip, so check it first with `verifyZipPassword`.
 */
export async function writeChangedZip(
  source: string,
  destination: string,
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  const reader = await openReader(source);

  try {
    const entries = await reader.getEntries();
    const encryption = toEncryption(newPassword);
    const rekey: CopyEntry = (writer, entry) => rekeyEntry(writer, entry, oldPassword, encryption);
    await writeToDestination(destination, (writable) => copyEntries(writable, entries, rekey));
  } finally {
    await reader.close();
  }
}
