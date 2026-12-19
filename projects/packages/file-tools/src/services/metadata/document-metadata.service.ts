import { runAppleScript } from '@alfredo/run-applescript';
import { documentMetadataSchema } from '../../models/metadata.model';
import type { DocumentMetadata } from '../../models/metadata.model';
import { READ_DOCUMENT_METADATA_SCRIPT } from './document-metadata.script';

export async function readDocumentMetadata(path: string): Promise<DocumentMetadata> {
  const raw = await runAppleScript(READ_DOCUMENT_METADATA_SCRIPT, { language: 'JavaScript', args: [path] });

  return documentMetadataSchema.parse(JSON.parse(raw));
}
