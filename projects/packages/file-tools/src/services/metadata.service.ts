import type { MetadataSection } from '../models/metadata.model';
import { readExtendedAttributes } from './extended-attributes.service';

export async function readMetadata(path: string): Promise<MetadataSection[]> {
  const attributes = await readExtendedAttributes(path);

  return [attributes];
}
