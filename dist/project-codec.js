'use strict';

// Codec v1 is independent of both the project file and the AI response schema.
// Frames are row-major. Each frame starts on a byte boundary, high nibble first.
const projectCodec = (() => {
  function check(ok) {
    if (!ok) throw Error('Invalid project animation data.');
  }

  function pack(frames, { width, height }) {
    const cells = width * height;
    check(frames.length > 0 && frames.length <= 120);
    const colors = new Map([[0, 0]]);
    for (const frame of frames) {
      check(frame.length === cells);
      for (const rgb of frame) {
        check(Number.isInteger(rgb) && rgb >= 0 && rgb <= 0xffffff);
        if (colors.size <= 256 && !colors.has(rgb)) colors.set(rgb, colors.size);
      }
    }
    const bits = colors.size <= 16 ? 4 : colors.size <= 256 ? 8 : 24;
    const palette = bits === 24 ? [] : [...colors.keys()];
    const stride = Math.ceil(cells * bits / 8);
    const data = new Uint8Array(stride * frames.length);
    frames.forEach((frame, index) => {
      let offset = index * stride;
      for (let i = 0; i < cells; i++) {
        const rgb = frame[i];
        if (bits === 24) {
          data[offset++] = rgb >>> 16;
          data[offset++] = rgb >>> 8;
          data[offset++] = rgb;
        } else if (bits === 8) data[offset++] = colors.get(rgb);
        else data[offset + (i >> 1)] |= colors.get(rgb) << (i % 2 ? 0 : 4);
      }
    });
    return { codec: 1, width, height, count: frames.length, bits, palette, encoding: 'raw', data };
  }

  async function compress(raw) {
    if (!globalThis.CompressionStream || !globalThis.DecompressionStream) return raw;
    const stride = raw.data.length / raw.count;
    const delta = raw.data.slice();
    for (let i = stride; i < delta.length; i++) delta[i] ^= raw.data[i - stride];
    let best = raw;
    for (const [encoding, bytes] of [['gzip', raw.data], ['xor-gzip', delta]]) {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      const data = new Uint8Array(await new Response(stream).arrayBuffer());
      if (data.length < best.data.length) best = { ...raw, encoding, data };
    }
    return best;
  }

  // Load the local, pinned decoder only on browsers missing native gzip.
  let decoder;
  function fallbackDecoder() {
    if (typeof module === 'object' && module.exports) return require('./vendor/pako-inflate.js');
    decoder ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/pako-inflate.js';
      script.onload = () => resolve(globalThis.pako);
      script.onerror = () => reject(Error('Could not load the project decoder.'));
      document.head.append(script);
    });
    return decoder;
  }

  async function inflate(bytes, size) {
    if (!globalThis.DecompressionStream) {
      const { Inflate } = await fallbackDecoder();
      const inflater = new Inflate({ windowBits: 31, chunkSize: 8192 });
      const result = new Uint8Array(size);
      let offset = 0;
      inflater.onData = chunk => {
        check(offset + chunk.length <= size);
        result.set(chunk, offset);
        offset += chunk.length;
      };
      check(inflater.push(bytes, true) && inflater.ended && !inflater.err && offset === size);
      return result;
    }
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const result = new Uint8Array(size);
    let pos = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        check(pos + value.length <= size);
        result.set(value, pos);
        pos += value.length;
      }
      check(pos === size);
      return result;
    } finally {
      await reader.cancel().catch(() => {});
    }
  }

  async function unpack(record, profile) {
    const { codec, width, height, count, bits, palette, encoding, data } = record;
    check(codec === 1 && width === profile.width && height === profile.height &&
      Number.isInteger(count) && count >= 1 && count <= 120 && [4, 8, 24].includes(bits) &&
      ['raw', 'gzip', 'xor-gzip'].includes(encoding));
    check(Array.isArray(palette) && (bits === 24 ? palette.length === 0 :
      palette.length <= 2 ** bits && palette[0] === 0 && new Set(palette).size === palette.length &&
      palette.every(c => Number.isInteger(c) && c >= 0 && c <= 0xffffff)));
    const cells = width * height;
    const stride = Math.ceil(cells * bits / 8);
    const size = stride * count;
    check(data instanceof Uint8Array && data.length > 0 && data.length <= size);
    const bytes = encoding === 'raw' ? data : await inflate(data, size);
    check(bytes.length === size);
    if (encoding === 'xor-gzip') {
      for (let i = stride; i < size; i++) bytes[i] ^= bytes[i - stride];
    }
    return Array.from({ length: count }, (_, index) => {
      let offset = index * stride;
      if (bits === 4 && cells % 2) check(!(bytes[offset + stride - 1] & 15));
      return Array.from({ length: cells }, (_, i) => {
        if (bits === 24) return bytes[offset++] << 16 | bytes[offset++] << 8 | bytes[offset++];
        const key = bits === 8 ? bytes[offset++] : (bytes[offset + (i >> 1)] >> (i % 2 ? 0 : 4)) & 15;
        check(key < palette.length);
        return palette[key];
      });
    });
  }

  function portable(record) {
    let binary = '';
    for (let i = 0; i < record.data.length; i += 8192) {
      binary += String.fromCharCode(...record.data.subarray(i, i + 8192));
    }
    return { ...record, data: btoa(binary) };
  }

  function fromFile(record, profile) {
    check(typeof record?.data === 'string' && record.data.length <= profile.width * profile.height * 120 * 4);
    const binary = atob(record.data);
    check(btoa(binary) === record.data);
    return unpack({ ...record, data: Uint8Array.from(binary, c => c.charCodeAt(0)) }, profile);
  }

  return { pack, compress, unpack, portable, fromFile };
})();

if (typeof module === 'object' && module.exports) module.exports = projectCodec;
