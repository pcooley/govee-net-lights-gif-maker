'use strict';

// Animation interchange v2. Independent of saved-project file versions.
const COMPACT_LIMITS = Object.freeze({ bytes: 262144, sprites: 64, spritePixels: 16384,
  side: 96, tracks: 128, groups: 16, keys: 120, frames: 120, work: 2000000, pixels: 240000 });

function compactArtSchema(frameCount, width = 96, height = 96, cap = 12) {
  const maximum = frameCount ?? 120;
  const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
  const array = (items, maxItems, minItems = 0) => ({ type: 'array', items, minItems, maxItems });
  const object = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, properties, required });
  const tuple = prefixItems => ({ type: 'array', prefixItems, items: false, minItems: prefixItems.length, maxItems: prefixItems.length });
  const name = { type: 'string', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,31}$(?![\\s\\S])' };
  const position = tuple([integer(1, maximum), integer(-4096, 4096), integer(-4096, 4096)]);
  const motion = object({ keys: array(position, 120, 1), interpolation: { enum: ['step', 'linear'] } }, ['keys']);
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...object({
      format: { const: 'netlight-studio-animation' },
      version: { const: 2 },
      palette: { type: 'object', maxProperties: cap, propertyNames: { minLength: 1, maxLength: 1, pattern: '^[A-L]$' },
        additionalProperties: { type: 'string', minLength: 7, maxLength: 7, pattern: '^#[0-9A-Fa-f]{6}$' } },
      frameCount: frameCount === undefined ? integer(2, 120) : { const: frameCount },
      background: array(tuple([integer(0, width - 1), integer(0, height - 1),
        { type: 'string', minLength: 1, maxLength: width, pattern: '^[.A-L]+$(?![\\s\\S])' }]), 16384),
      sprites: { type: 'object', maxProperties: 64, propertyNames: name,
        additionalProperties: array({ type: 'string', minLength: 1, maxLength: 96, pattern: '^[.A-L]+$(?![\\s\\S])' }, 96, 1) },
      tracks: array(object({
        from: integer(1, maximum), to: integer(1, maximum),
        keys: array(tuple([...position.prefixItems, name]), 120, 1),
        interpolation: { enum: ['step', 'linear'] }, transparent: { type: 'boolean' },
        wrap: { enum: ['none', 'x', 'y', 'both'] }, group: name,
        mirror: { type: 'boolean' }, turn: { enum: [0, 90, 180, 270] }, period: integer(1, maximum)
      }, ['from', 'to', 'keys']), 128),
      groups: { type: 'object', maxProperties: 16, propertyNames: name, additionalProperties: motion },
      camera: motion
    }, ['format', 'version', 'palette', 'frameCount', 'background', 'sprites', 'tracks'])
  };
}

function renderCompactArt(art, width, height) {
  const fail = (path, message) => { throw Error('Compact v2 ' + path + ': ' + message); };
  const plain = value => value && typeof value === 'object' && !Array.isArray(value);
  function object(value, path, required, optional = []) {
    if (!plain(value)) fail(path, 'expected an object.');
    for (const key of required) if (!Object.hasOwn(value, key)) fail(path + '.' + key, 'required field missing.');
    for (const key of Object.keys(value)) if (![...required, ...optional].includes(key)) fail(path + '.' + key, 'unknown field.');
  }
  function integer(value, path, min, max) {
    if (!Number.isInteger(value) || value < min || value > max) fail(path, 'expected a whole number from ' + min + ' to ' + max + '.');
  }
  function list(value, path, min, max) {
    if (!Array.isArray(value) || value.length < min || value.length > max) fail(path, 'expected ' + min + '–' + max + ' entries.');
  }
  const name = /^[A-Za-z][A-Za-z0-9_-]{0,31}$(?![\s\S])/;
  function dictionary(value, path, max) {
    if (!plain(value) || Object.keys(value).length > max) fail(path, 'expected at most ' + max + ' named entries.');
    for (const key of Object.keys(value)) if (!name.test(key)) fail(path, 'names must start with a letter and use at most 32 letters, digits, underscores or hyphens.');
  }
  object(art, '$', ['version', 'palette', 'frameCount', 'background', 'sprites', 'tracks'], ['format', 'groups', 'camera']);
  if (art.format !== undefined && art.format !== 'netlight-studio-animation') fail('format', 'unsupported document family.');
  if (art.version !== 2) fail('version', 'only version 2 is supported.');
  integer(width, 'width', 1, 96);
  integer(height, 'height', 1, 96);
  integer(art.frameCount, 'frameCount', 2, COMPACT_LIMITS.frames);
  if (width * height * art.frameCount > COMPACT_LIMITS.pixels) fail('frameCount', 'expanded pixel limit exceeded.');
  if (new TextEncoder().encode(JSON.stringify(art)).length > COMPACT_LIMITS.bytes) fail('$', 'input exceeds 256 KiB.');
  if (!plain(art.palette) || Object.keys(art.palette).length > 12) fail('palette', 'use at most 12 colors.');
  const colors = new Map([['.', 0]]);
  for (const [letter, color] of Object.entries(art.palette)) {
    if (letter.length !== 1 || !/^[A-L]$/.test(letter) || typeof color !== 'string' || color.length !== 7 || !/^#[0-9a-f]{6}$/i.test(color)) fail('palette.' + letter, 'use A–L and six-digit #RRGGBB colors.');
    colors.set(letter, parseInt(color.slice(1), 16));
  }
  function pixels(value, path, max) {
    if (typeof value !== 'string' || !value.length || value.length > max || /[^.A-L]/.test(value)) fail(path, 'use only dots and A–L within the size limit.');
    for (const letter of value) if (!colors.has(letter)) fail(path, 'palette is missing ' + letter + '.');
  }
  list(art.background, 'background', 0, 16384);
  let backgroundPixels = 0;
  art.background.forEach((run, i) => {
    const p = 'background[' + i + ']';
    list(run, p, 3, 3);
    integer(run[0], p + '[0]', 0, width - 1);
    integer(run[1], p + '[1]', 0, height - 1);
    pixels(run[2], p + '[2]', width - run[0]);
    backgroundPixels += run[2].length;
  });
  if (backgroundPixels > COMPACT_LIMITS.pixels) fail('background', 'pixel limit exceeded.');
  dictionary(art.sprites, 'sprites', COMPACT_LIMITS.sprites);
  let spritePixels = 0;
  for (const [key, rows] of Object.entries(art.sprites)) {
    const p = 'sprites.' + key;
    list(rows, p, 1, COMPACT_LIMITS.side);
    rows.forEach((row, i) => {
      pixels(row, p + '[' + i + ']', COMPACT_LIMITS.side);
      if (row.length !== rows[0].length) fail(p, 'sprite rows must have equal width.');
      spritePixels += row.length;
    });
  }
  if (spritePixels > COMPACT_LIMITS.spritePixels) fail('sprites', 'combined sprite area exceeds 16384 pixels.');
  function motion(value, path, first = 1, last = art.frameCount, sprite = false) {
    list(value.keys, path + '.keys', 1, COMPACT_LIMITS.keys);
    if (value.interpolation !== undefined && !['step', 'linear'].includes(value.interpolation)) fail(path + '.interpolation', 'choose step or linear.');
    let previous = first - 1;
    for (const [i, key] of value.keys.entries()) {
      const p = path + '.keys[' + i + ']';
      list(key, p, sprite ? 4 : 3, sprite ? 4 : 3);
      integer(key[0], p + '[0]', first, last);
      if (key[0] <= previous) fail(p, 'frames must be strictly increasing.');
      previous = key[0];
      integer(key[1], p + '[1]', -4096, 4096);
      integer(key[2], p + '[2]', -4096, 4096);
      if (sprite && (typeof key[3] !== 'string' || !Object.hasOwn(art.sprites, key[3]))) fail(p + '[3]', 'unknown sprite.');
    }
    if (value.keys[0][0] !== first) fail(path + '.keys[0]', 'first key must start at frame ' + first + '.');
  }
  const groups = art.groups === undefined ? {} : art.groups;
  dictionary(groups, 'groups', COMPACT_LIMITS.groups);
  for (const [key, group] of Object.entries(groups)) {
    object(group, 'groups.' + key, ['keys'], ['interpolation']);
    motion(group, 'groups.' + key);
  }
  if (art.camera !== undefined) {
    object(art.camera, 'camera', ['keys'], ['interpolation']);
    motion(art.camera, 'camera');
  }
  list(art.tracks, 'tracks', 0, COMPACT_LIMITS.tracks);
  let work = width * height * art.frameCount + backgroundPixels;
  for (const [i, track] of art.tracks.entries()) {
    const p = 'tracks[' + i + ']';
    object(track, p, ['from', 'to', 'keys'], ['interpolation', 'transparent', 'wrap', 'group', 'mirror', 'turn', 'period']);
    integer(track.from, p + '.from', 1, art.frameCount);
    integer(track.to, p + '.to', track.from, art.frameCount);
    const duration = track.to - track.from + 1;
    if (track.period !== undefined) integer(track.period, p + '.period', 1, duration);
    motion(track, p, track.from, track.from + (track.period ?? duration) - 1, true);
    for (const flag of ['transparent', 'mirror']) if (track[flag] !== undefined && typeof track[flag] !== 'boolean') fail(p + '.' + flag, 'expected true or false.');
    if (track.wrap !== undefined && !['none', 'x', 'y', 'both'].includes(track.wrap)) fail(p + '.wrap', 'choose none, x, y or both.');
    if (track.turn !== undefined && ![0, 90, 180, 270].includes(track.turn)) fail(p + '.turn', 'choose 0, 90, 180 or 270 degrees.');
    if (track.group !== undefined && (typeof track.group !== 'string' || !Object.hasOwn(groups, track.group))) fail(p + '.group', 'unknown group.');
    const area = Math.max(...track.keys.map(key => art.sprites[key[3]].length * art.sprites[key[3]][0].length));
    work += area * duration;
    if (work > COMPACT_LIMITS.work) fail(p, 'rendering work exceeds 2000000 pixel visits.');
  }

  // All input and work are checked before allocating the editable timeline.
  const base = Array(width * height).fill(0);
  for (const [x, y, row] of art.background) for (let j = 0; j < row.length; j++) base[y * width + x + j] = colors.get(row[j]);
  function sample(value, frame) {
    const keys = value.keys;
    let i = 0;
    while (i + 1 < keys.length && keys[i + 1][0] <= frame) i++;
    const a = keys[i], b = keys[i + 1];
    const t = value.interpolation === 'linear' && b ? (frame - a[0]) / (b[0] - a[0]) : 0;
    return [Math.round(a[1] + (b ? b[1] - a[1] : 0) * t), Math.round(a[2] + (b ? b[2] - a[2] : 0) * t), a[3]];
  }
  const wrap = (value, size) => ((value % size) + size) % size;
  return Array.from({ length: art.frameCount }, (_, index) => {
    const frame = index + 1, result = base.slice();
    const camera = art.camera ? sample(art.camera, frame) : [0, 0];
    for (const track of art.tracks) {
      if (frame < track.from || frame > track.to) continue;
      const time = track.period ? track.from + (frame - track.from) % track.period : frame;
      const [x, y, pose] = sample(track, time);
      const offset = track.group ? sample(groups[track.group], frame) : [0, 0];
      const rows = art.sprites[pose], h = rows.length, w = rows[0].length;
      for (let sy = 0; sy < h; sy++) for (let sx = 0; sx < w; sx++) {
        const letter = rows[sy][sx];
        if (letter === '.' && track.transparent !== false) continue;
        const mx = track.mirror ? w - 1 - sx : sx;
        const [rx, ry] = track.turn === 90 ? [h - 1 - sy, mx] : track.turn === 180 ? [w - 1 - mx, h - 1 - sy] : track.turn === 270 ? [sy, w - 1 - mx] : [mx, sy];
        let dx = x + offset[0] - camera[0] + rx, dy = y + offset[1] - camera[1] + ry;
        if (track.wrap === 'x' || track.wrap === 'both') dx = wrap(dx, width);
        if (track.wrap === 'y' || track.wrap === 'both') dy = wrap(dy, height);
        if (dx >= 0 && dx < width && dy >= 0 && dy < height) result[dy * width + dx] = colors.get(letter);
      }
    }
    return result;
  });
}

function compactArtToV1(art, width, height) {
  const frames = renderCompactArt(art, width, height);
  const letters = new Map(Object.entries(art.palette).map(([key, value]) => [parseInt(value.slice(1), 16), key]));
  letters.set(0, '.');
  return { palette: { ...art.palette }, background: [], frames: frames.map(frame => {
    const runs = [];
    for (let y = 0; y < height; y++) {
      const row = frame.slice(y * width, (y + 1) * width).map(color => letters.get(color)).join('');
      const x = row.search(/[^.]/);
      if (x >= 0) runs.push([x, y, row.slice(x).replace(/\.+$/, '')]);
    }
    return runs;
  }) };
}

if (typeof module === 'object' && module.exports) module.exports = { renderCompactArt };
