import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

declare const $: JxaValue;
declare const ObjC: JxaValue;

/** PDFKit goes first, for the reason in `document-metadata.script.ts` */
function writeCleanDocument(argv: string[]): string {
  ObjC.import('Foundation');
  ObjC.import('ImageIO');
  ObjC.import('PDFKit');

  /** High enough that a second JPEG compression is hard to see */
  const LOSSY_QUALITY = 0.95;

  /**
   * The pages move into a new document, because the author can also sit in the XMP stream of the old document,
   * and PDFKit has no call that removes it. An encrypted PDF is refused: a copy would drop its protection.
   */
  function writeCleanPdf(sourceUrl: JxaValue, destinationUrl: JxaValue): string {
    const source = $.PDFDocument.alloc.initWithURL(sourceUrl);
    if (source.isNil()) {
      return 'none';
    }

    if (source.isEncrypted) {
      return 'failed';
    }

    const clean = $.PDFDocument.alloc.init;
    const pageCount = Number(source.pageCount);
    for (let index = 0; index < pageCount; index++) {
      clean.insertPageAtIndex(source.pageAtIndex(index), index);
    }

    return clean.writeToURL(destinationUrl) ? 'pdf' : 'failed';
  }

  function readProperties(reference: JxaValue): JxaValue {
    return ObjC.deepUnwrap(ObjC.castRefToObject(reference));
  }

  /** The timing of an animation is not metadata about a person, and without it every frame shows for no time */
  function keepAnimation(kept: Record<string, unknown>, properties: JxaValue): void {
    if (properties && properties['{GIF}']) {
      kept['{GIF}'] = properties['{GIF}'];
    }
  }

  /**
   * Only the pixels and the orientation go into the copy. The decoded image carries no EXIF, GPS, IPTC or XMP,
   * and without the orientation a photo taken sideways would show rotated.
   */
  function writeCleanImage(sourceUrl: JxaValue, destinationUrl: JxaValue): string {
    const source = $.CGImageSourceCreateWithURL(sourceUrl, $());
    const firstProperties = readProperties($.CGImageSourceCopyPropertiesAtIndex(source, 0, $()));
    if (!firstProperties) {
      return 'none';
    }

    const frameCount = Number($.CGImageSourceGetCount(source));
    const type = $.CGImageSourceGetType(source);
    const destination = $.CGImageDestinationCreateWithURL(destinationUrl, type, frameCount, $());
    if (!destination) {
      return 'failed';
    }

    const containerKept: Record<string, unknown> = {};
    keepAnimation(containerKept, readProperties($.CGImageSourceCopyProperties(source, $())));
    $.CGImageDestinationSetProperties(destination, $(containerKept));

    for (let frame = 0; frame < frameCount; frame++) {
      const frameProperties = readProperties($.CGImageSourceCopyPropertiesAtIndex(source, frame, $()));
      const kept: Record<string, unknown> = { kCGImageDestinationLossyCompressionQuality: LOSSY_QUALITY };
      keepAnimation(kept, frameProperties);
      if (frameProperties && frameProperties.Orientation) {
        kept.Orientation = frameProperties.Orientation;
      }

      const image = $.CGImageSourceCreateImageAtIndex(source, frame, $());
      $.CGImageDestinationAddImage(destination, image, $(kept));
    }

    return $.CGImageDestinationFinalize(destination) ? 'image' : 'failed';
  }

  const sourceUrl = $.NSURL.fileURLWithPath(argv[0]);
  const destinationUrl = $.NSURL.fileURLWithPath(argv[1]);
  const pdfKind = writeCleanPdf(sourceUrl, destinationUrl);

  return pdfKind === 'none' ? writeCleanImage(sourceUrl, destinationUrl) : pdfKind;
}

/**
 * JXA, run by osascript with the source and the destination path. It prints `pdf` or `image` for the kind of file it
 * wrote, `none` for another kind of file, and `failed` for a PDF or an image that it could not write clean.
 */
export const WRITE_CLEAN_DOCUMENT_SCRIPT = toJxaScript(writeCleanDocument);
