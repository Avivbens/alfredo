import { ContentInfo, SignedData, TSTInfo, id_eContentType_TSTInfo } from 'pkijs';
import { TIMESTAMP_ATTRIBUTE } from '../../config/constants';
import type { TrustedTimestamp } from '../../models/signature.model';
import { verifySignedData } from './signed-data.service';

/** Resolves to null when the token is not a valid timestamp of this signature */
export async function readTimestamp(token: ContentInfo, signature: Uint8Array): Promise<TrustedTimestamp | null> {
  try {
    const signedData = new SignedData({ schema: token.content });
    const { eContentType, eContent } = signedData.encapContentInfo;
    if (eContentType !== id_eContentType_TSTInfo || !eContent) {
      return null;
    }

    const check = await verifySignedData(signedData, signature);
    if (signedData.signerInfos.length !== 1 || check.kind !== 'valid') {
      return null;
    }

    const content = eContent.getValue();
    const { genTime } = TSTInfo.fromBER(content);
    return { at: genTime, certificates: check.certificates };
  } catch {
    return null;
  }
}

export async function readOwnTimestamp({ signerInfos }: SignedData): Promise<TrustedTimestamp | null> {
  const [signerInfo] = signerInfos;
  const attribute = signerInfo?.unsignedAttrs?.attributes.find(({ type }) => type === TIMESTAMP_ATTRIBUTE);
  if (!signerInfo || !attribute) {
    return null;
  }

  const token = new ContentInfo({ schema: attribute.values[0] });
  return readTimestamp(token, signerInfo.signature.valueBlock.valueHexView);
}
