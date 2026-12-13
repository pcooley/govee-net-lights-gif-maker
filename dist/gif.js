/* GIF89a encoder for the editor's RGB frames. */
function encodeGif(frames, width, height, fps) {
  const colors = new Map();
  for (const frame of frames) {
    for (const color of frame) colors.set(color, (colors.get(color) || 0) + 1);
  }
  colors.delete(0);
  const palette = [0, ...[...colors].sort((a, b) => b[1] - a[1]).slice(0, 255).map(([color]) => color)];
  const indices = new Map(palette.map((color, index) => [color, index]));
  const rgb = color => [color >> 16, (color >> 8) & 255, color & 255];
  const rgbPalette = palette.map(rgb);
  function indexFor(color) {
    if (indices.has(color)) return indices.get(color);
    const [r, g, b] = rgb(color);
    let best = 1;
    let error = Infinity;
    for (let i = 1; i < rgbPalette.length; i++) {
      const [pr, pg, pb] = rgbPalette[i];
      const distance = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
      if (distance < error) {
        best = i;
        error = distance;
      }
    }
    indices.set(color, best);
    return best;
  }

  return encodeIndexedGif(frames.length, width, height, fps, palette,
    index => Uint8Array.from(frames[index], indexFor));
}

function encodeIndexedGif(frameCount, width, height, fps, palette, frameAt) {
  const bytes = [];
  const write = (...values) => bytes.push(...values);
  const word = number => write(number & 255, (number >> 8) & 255);
  const ascii = value => write(...Array.from(value, character => character.charCodeAt(0)));
  ascii('GIF89a');
  word(width);
  word(height);
  write(0xf7, 0, 0);
  for (let i = 0; i < 256; i++) {
    const color = palette[i] || 0;
    write(color >> 16, (color >> 8) & 255, color & 255);
  }
  write(0x21, 0xff, 11);
  ascii('NETSCAPE2.0');
  write(3, 1, 0, 0, 0);

  function compress(frame) {
    const data = [];
    let bits = 0;
    let buffered = 0;
    let nextCode = 258;
    let dictionary = new Map();
    // Clear before the dictionary reaches the 10-bit boundary.
    function code(value) {
      buffered |= value << bits;
      bits += 9;
      while (bits >= 8) {
        data.push(buffered & 255);
        buffered >>= 8;
        bits -= 8;
      }
    }
    code(256);
    let prefix = frame[0];
    for (let i = 1; i < frame.length; i++) {
      const suffix = frame[i];
      const key = prefix * 256 + suffix;
      const match = dictionary.get(key);
      if (match !== undefined) {
        prefix = match;
        continue;
      }
      code(prefix);
      if (nextCode === 510) {
        code(256);
        nextCode = 258;
        dictionary = new Map();
      } else {
        dictionary.set(key, nextCode++);
      }
      prefix = suffix;
    }
    code(prefix);
    code(257);
    if (bits) data.push(buffered & 255);
    return data;
  }

  for (let index = 0; index < frameCount; index++) {
    write(0x21, 0xf9, 4, 4);
    word(Math.round((index + 1) * 100 / fps) - Math.round(index * 100 / fps));
    write(0, 0, 0x2c);
    word(0);
    word(0);
    word(width);
    word(height);
    write(0, 8);
    const data = compress(frameAt(index));
    for (let start = 0; start < data.length; start += 255) {
      const block = data.slice(start, start + 255);
      write(block.length, ...block);
    }
    write(0);
  }
  write(0x3b);
  return new Uint8Array(bytes);
}
