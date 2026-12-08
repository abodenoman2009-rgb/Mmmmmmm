const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// Standard IEEE 802.3 CRC32 table for PNG chunk integrity
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildPngTextChunk(keyword: string, text: string): Buffer {
  const keyBuf = Buffer.from(keyword, 'latin1');
  const valBuf = Buffer.from(text, 'utf8');
  const data = Buffer.concat([keyBuf, Buffer.from([0]), valBuf]);
  const typeBuf = Buffer.from('tEXt', 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Embeds invisible AI provenance metadata into PNG (tEXt chunk) or JPEG (COM 0xFFFE segment).
 * Keeps pixel content 100% lossless while marking the asset as AI-generated Virtual Try-On.
 */
export function embedAiProvenanceMetadata(
  imageBuffer: Buffer,
  mimeType: string,
  metadata: Record<string, string>
): { buffer: Buffer; embedded: boolean } {
  const payload = JSON.stringify({
    generator: 'AI Virtual Try-On',
    aiGenerated: true,
    ...metadata,
  });

  // PNG: insert tEXt chunk immediately after IHDR (byte offset 33)
  if (
    mimeType.includes('png') &&
    imageBuffer.length > 33 &&
    imageBuffer.subarray(0, 8).equals(PNG_SIGNATURE)
  ) {
    const ihdrLength = imageBuffer.readUInt32BE(8);
    const insertOffset = 8 + 4 + 4 + ihdrLength + 4;
    if (insertOffset <= imageBuffer.length) {
      const chunk = buildPngTextChunk('AI-Provenance', payload);
      return {
        buffer: Buffer.concat([
          imageBuffer.subarray(0, insertOffset),
          chunk,
          imageBuffer.subarray(insertOffset),
        ]),
        embedded: true,
      };
    }
  }

  // JPEG: insert COM (0xFF 0xFE) marker right after SOI (0xFF 0xD8)
  if (
    (mimeType.includes('jpeg') || mimeType.includes('jpg')) &&
    imageBuffer.length > 4 &&
    imageBuffer[0] === 0xff &&
    imageBuffer[1] === 0xd8
  ) {
    const commentText = `AI-Provenance:${payload}`;
    const commentBytes = Buffer.from(commentText, 'utf8');
    if (commentBytes.length <= 65530) {
      const segment = Buffer.alloc(4 + commentBytes.length);
      segment[0] = 0xff;
      segment[1] = 0xfe;
      segment.writeUInt16BE(commentBytes.length + 2, 2);
      commentBytes.copy(segment, 4);
      return {
        buffer: Buffer.concat([
          imageBuffer.subarray(0, 2),
          segment,
          imageBuffer.subarray(2),
        ]),
        embedded: true,
      };
    }
  }

  return { buffer: imageBuffer, embedded: false };
}

/**
 * Extracts AI-Provenance metadata from a PNG or JPEG buffer for verification.
 */
export function extractAiProvenanceMetadata(imageBuffer: Buffer): string | null {
  if (imageBuffer.length > 33 && imageBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    let offset = 8;
    while (offset + 12 <= imageBuffer.length) {
      const length = imageBuffer.readUInt32BE(offset);
      const type = imageBuffer.subarray(offset + 4, offset + 8).toString('ascii');
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd + 4 > imageBuffer.length) break;
      if (type === 'tEXt') {
        const chunkData = imageBuffer.subarray(dataStart, dataEnd);
        const sep = chunkData.indexOf(0);
        if (sep > 0) {
          const key = chunkData.subarray(0, sep).toString('latin1');
          if (key === 'AI-Provenance') {
            return chunkData.subarray(sep + 1).toString('utf8');
          }
        }
      }
      offset = dataEnd + 4;
    }
  }

  if (imageBuffer.length > 4 && imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= imageBuffer.length) {
      if (imageBuffer[offset] !== 0xff) break;
      const marker = imageBuffer[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const segLen = imageBuffer.readUInt16BE(offset + 2);
      if (offset + 2 + segLen > imageBuffer.length) break;
      if (marker === 0xfe) {
        const raw = imageBuffer.subarray(offset + 4, offset + 2 + segLen).toString('utf8');
        if (raw.startsWith('AI-Provenance:')) {
          return raw.slice('AI-Provenance:'.length);
        }
      }
      offset += 2 + segLen;
    }
  }

  return null;
}
