'use strict';

// Check dimensions before asking Chromium to decompress the selected snapshot.
function dimensions(bytes, png) {
  if (png && bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR') {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (!png && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let i = 2; i + 8 < bytes.length && bytes[i] === 0xff;) {
      if (bytes[i + 1] === 0xff) { i++; continue; }
      const marker = bytes[i + 1], length = bytes.readUInt16BE(i + 2);
      if (length < 2 || i + 2 + length > bytes.length || marker === 0xda) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
      i += 2 + length;
    }
  }
  return [0, 0];
}

function prepareImage(buffer, name) {
  const [width, height] = dimensions(buffer, /\.png$/i.test(name));
  if (!width || !height || width * height > 16000000 || Math.max(width, height) > 12000) {
    throw new Error('请选择有效的 PNG 或 JPEG 图片，最多 1600 万像素，最长边 12000 像素。');
  }
  const { nativeImage } = require('electron');
  const image = nativeImage.createFromBuffer(buffer);
  if (image.isEmpty()) throw new Error('无法解码图片，请重新选择 PNG 或 JPEG 文件。');
  const size = image.getSize();
  const edge = size.width >= size.height ? 'width' : 'height';
  const preview = size[edge] > 1600 ? image.resize({ [edge]: 1600 }) : image;
  return {
    ...size, preview: preview.toDataURL(), thumbnail: preview.resize({ [edge]: Math.min(80, size[edge]) }).toDataURL(),
    pixels(region) {
      if (region == null) return preview.toPNG();
      const { x, y, width, height } = region;
      if (![x, y, width, height].every(Number.isSafeInteger) || x < 0 || y < 0 || width < 1 || height < 1
          || x + width > size.width || y + height > size.height) throw new Error('图片选区无效，请重新框选。');
      const crop = image.crop({ x, y, width, height });
      const scale = Math.min(3, 1600 / Math.max(width, height));
      return crop.resize({ width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), quality: 'best' }).toPNG();
    }
  };
}

module.exports = { prepareImage };
