import { toDocumentSections } from '../../common/document-sections.util';
import type { MetadataSection } from '../../models/metadata.model';
import { readDocumentMetadata } from './document-metadata.service';
import { readExtendedAttributes } from './extended-attributes.service';

export async function readMetadata(path: string): Promise<MetadataSection[]> {
  const [document, attributes] = await Promise.all([readDocumentMetadata(path), readExtendedAttributes(path)]);
  const documentSections = toDocumentSections(document);

  return [...documentSections, attributes];
}
