import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { XATTR_BIN } from '../../config/constants';
import type { MetadataField, MetadataSection } from '../../models/metadata.model';

const execFileAsync = promisify(execFile);

const PLUTIL_BIN = '/usr/bin/plutil';

const SECTION_TITLE = 'Extended attributes';
const QUARANTINE_ATTRIBUTE = 'com.apple.quarantine';
const WHERE_FROM_ATTRIBUTE = 'com.apple.metadata:kMDItemWhereFroms';
const TAGS_ATTRIBUTE = 'com.apple.metadata:_kMDItemUserTags';
const KNOWN_ATTRIBUTES = [QUARANTINE_ATTRIBUTE, WHERE_FROM_ATTRIBUTE, TAGS_ATTRIBUTE];

const stringListSchema = z.array(z.string());

async function listAttributeNames(path: string): Promise<string[]> {
  const { stdout } = await execFileAsync(XATTR_BIN, [path]);

  return stdout.split('\n').filter(Boolean);
}

/** macOS stores these values as binary property lists, and `plutil` reads one from stdin */
async function readStringList(path: string, attribute: string): Promise<string[]> {
  const { stdout: hex } = await execFileAsync(XATTR_BIN, ['-px', attribute, path]);
  const binary = Buffer.from(hex.replace(/\s/g, ''), 'hex');
  const conversion = execFileAsync(PLUTIL_BIN, ['-convert', 'json', '-o', '-', '-']);
  conversion.child.stdin?.end(binary);
  const { stdout: json } = await conversion;

  return stringListSchema.parse(JSON.parse(json));
}

/** The value reads `flags;timestamp;app;id`, and the app is the part that means something to a person */
async function readQuarantineApp(path: string): Promise<string> {
  const { stdout } = await execFileAsync(XATTR_BIN, ['-p', QUARANTINE_ATTRIBUTE, path]);
  const [, , app] = stdout.trim().split(';');

  return app || 'set';
}

/** A Finder tag reads `name\ncolor index`, and only the name is shown */
function toTagName(tag: string): string {
  const [name = tag] = tag.split('\n');

  return name;
}

async function toField(path: string, attribute: string): Promise<MetadataField> {
  if (attribute === QUARANTINE_ATTRIBUTE) {
    const app = await readQuarantineApp(path);
    return { label: 'Quarantine', value: app };
  }

  if (attribute === WHERE_FROM_ATTRIBUTE) {
    const urls = await readStringList(path, attribute);
    return { label: 'Where from', value: urls.join(', ') };
  }

  const tags = await readStringList(path, attribute);
  return { label: 'Tags', value: tags.map(toTagName).join(', ') };
}

export async function readExtendedAttributes(path: string): Promise<MetadataSection> {
  const names = await listAttributeNames(path);
  const known = KNOWN_ATTRIBUTES.filter((attribute) => names.includes(attribute));
  const others = names.filter((name) => !KNOWN_ATTRIBUTES.includes(name));
  const knownFields = await Promise.all(known.map((attribute) => toField(path, attribute)));
  const otherFields = others.length > 0 ? [{ label: 'Other', value: others.join(', ') }] : [];

  return { title: SECTION_TITLE, fields: [...knownFields, ...otherFields] };
}
