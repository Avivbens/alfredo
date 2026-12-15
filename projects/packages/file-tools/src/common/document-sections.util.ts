import { z } from 'zod';
import type { DocumentMetadata, MetadataField, MetadataSection } from '../models/metadata.model';

const PDF_SECTION_TITLE = 'PDF properties';

/** ImageIO groups the properties under these keys. Only the groups that describe a person, a place or a device are shown */
const IMAGE_GROUPS = [
  { key: '{GPS}', title: 'Location' },
  { key: '{TIFF}', title: 'Camera and author' },
  { key: '{Exif}', title: 'Capture' },
  { key: '{IPTC}', title: 'Description' },
  { key: '{ExifAux}', title: 'Lens and serial number' },
  { key: '{PNG}', title: 'PNG text' },
];

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const valueSchema = z.union([scalarSchema, z.array(scalarSchema)]);
const groupSchema = z.record(z.string(), z.unknown());

function toField(label: string, raw: unknown): MetadataField | null {
  const parsed = valueSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }

  const value = Array.isArray(parsed.data) ? parsed.data.join(', ') : String(parsed.data);
  return { label, value };
}

function toFields(properties: Record<string, unknown>): MetadataField[] {
  return Object.entries(properties)
    .map(([label, raw]) => toField(label, raw))
    .filter((field): field is MetadataField => field !== null);
}

function toGroupSection(properties: Record<string, unknown>, key: string, title: string): MetadataSection {
  const group = groupSchema.safeParse(properties[key]);
  const fields = group.success ? toFields(group.data) : [];

  return { title, fields };
}

export function toDocumentSections(metadata: DocumentMetadata): MetadataSection[] {
  switch (metadata.kind) {
    case 'pdf': {
      return [{ title: PDF_SECTION_TITLE, fields: toFields(metadata.properties) }];
    }
    case 'image': {
      return IMAGE_GROUPS.map(({ key, title }) => toGroupSection(metadata.properties, key, title));
    }
    case 'none': {
      return [];
    }
  }
}
