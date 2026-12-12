'use strict';

const promptColors = {
  red: 0xf65762, orange: 0xff913b, amber: 0xffbd52, yellow: 0xffe076,
  gold: 0xffca5b, lime: 0xb5f585, green: 0x40c077, teal: 0x30b8a3,
  cyan: 0x52e4ed, blue: 0x478df3, navy: 0x273d77, indigo: 0x6153ab,
  purple: 0x9b64da, lavender: 0xbda6ff, violet: 0x9b64da, pink: 0xf582b6,
  magenta: 0xf054b5, white: 0xfff2d8, gray: 0x9ca5bb, grey: 0x9ca5bb,
  brown: 0x9b644d, black: 0
};

const promptSubjects = [
  ['aurora', /northern lights|auroras?/g, 0x54df9c],
  ['mountains', /mountains?|peaks?/g, 0x5957a0],
  ['ocean', /oceans?|sea|waves?|lakes?|water/g, 0x407fc8],
  ['snow', /snow(?:y|flakes?|fall)?/g, 0xddeeff],
  ['stars', /stars?|starry|sparkles?/g, 0xe3d8ff],
  ['moon', /(?:crescent |full )?moons?/g, 0xffdeb1],
  ['sun', /sun(?:set|rise)?s?/g, 0xffb04f],
  ['tree', /(?:christmas |pine )?(?:trees?|evergreens?|firs?|forest)/g, 0x36c183],
  ['pumpkin', /(?:jack[- ]o[’-]?[- ]?lanterns?|pumpkins?)/g, 0xff913b],
  ['ghost', /ghosts?/g, 0xddeaff],
  ['boat', /sailboats?|boats?|sail ships?/g, 0xffdc70],
  ['heart', /hearts?/g, 0xf56992],
  ['rocket', /rockets?|spaceships?/g, 0xaebffa],
  ['fish', /fish(?:es)?/g, 0xffa75b],
  ['cat', /cats?|kittens?/g, 0xffbe7e],
  ['house', /houses?|cabins?|cottages?/g, 0xe3775d],
  ['candy', /candy canes?|candy stripes?/g, 0xff526f],
  ['fire', /fire(?:place|light)?|flames?/g, 0xffa247]
];

const promptSprites = {
  tree: ['...a...', '..aaa..', '..aaa..', '.aaaaa.', '.aaaaa.', 'aaaaaaa', '...b...'],
  pumpkin: ['...g....', '..aaaa..', '.aaaaaa.', 'aa.aa.aa', 'aaaaaaaa', '.a....a.', '..aaaa..'],
  ghost: ['..aaa..', '.aaaaa.', '.a.a.a.', 'aaaaaaa', 'aaaaaaa', 'aa.a.aa', 'a.....a'],
  boat: ['....a....', '...aa....', '..aaa....', '.aaaa.a..', 'aaaaa.aa.', '#########', '.#######.'],
  heart: ['.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'],
  rocket: ['...a...', '..aaa..', '..a#a..', '..aaa..', '.aaaaa.', '.a.b.a.', '...b...'],
  fish: ['..aaaa..', '.aaaaaa.', 'aa.aaaaa', '.aaaaaa.', '..aaaa.a'],
  cat: ['a.....a', 'aa...aa', 'aaaaaaa', 'a.a.a.a', 'aaaaaaa', '.aa#aa.', '..aaa..'],
  house: ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '.####..', '.#b.#..', '.####..'],
  moon: ['..aa..', '.aaaa.', 'aaaaaa', 'aaaaaa', '.aaaa.', '..aa..'],
  crescent: ['..aaa.', '.aaa..', 'aaa...', 'aaa...', '.aaa..', '..aaa.'],
  sun: ['...a...', '...a...', '..aaa..', 'aaaaaaa', '..aaa..', '...a...', '...a...']
};

const bandNames = new Set(['aurora', 'mountains', 'ocean', 'snow', 'stars', 'candy', 'fire']);

function findPromptSubjects(prompt) {
  const phrase = prompt.toLowerCase().replace(/[!,;:]/g, ' ');
  const matches = [];
  for (const [type, pattern, defaultColor] of promptSubjects) {
    const words = new RegExp('\\b(?:' + pattern.source + ')\\b', 'g');
    for (const match of phrase.matchAll(words)) {
      matches.push({ type, name: match[0], index: match.index, end: match.index + match[0].length, color: defaultColor });
    }
  }
  matches.sort((a, b) => a.index - b.index || b.end - a.end);
  let end = 0;
  const subjects = [];
  for (const subject of matches) {
    if (subject.index < end) continue;
    const before = phrase.slice(end, subject.index).split(/\b(?:and|with|over|above|under|behind|beside|on)\b/).pop();
    const next = phrase.slice(subject.end).split(/\b(?:and|with|over|above|under|behind|beside)\b/)[0];
    const words = before.match(/\b[\w-]+\b/g) || [];
    const count = words.find(word => /^(?:[1-4]|one|two|three|four)$/.test(word));
    const colorName = words.reverse().find(word => Object.prototype.hasOwnProperty.call(promptColors, word));
    if (colorName) subject.color = promptColors[colorName];
    subject.count = ({ one: 1, two: 2, three: 3, four: 4 })[count] || Number(count) || 1;
    subject.side = /\bleft\b/.test(next) ? 'left' : /\bright\b/.test(next) ? 'right' : '';
    subjects.push(subject);
    end = subject.end;
  }
  return subjects;
}

function makePromptFrame(subjects, prompt, seed) {
  const frame = empty();
  const put = (x, y, color) => {
    if (inside(x, y)) frame[offset(x, y)] = color;
  };
  const bands = new Map(subjects.filter(({ type }) => bandNames.has(type)).map(item => [item.type, item.color]));
  const ground = bands.has('ocean') ? 8 : bands.has('snow') ? 10 : 11;
  const skyObjects = new Set(['moon', 'sun', 'rocket']);
  const objects = subjects.filter(({ type }) => !bandNames.has(type))
    .flatMap(item => Array.from({ length: item.count }, () => item)).slice(0, 5);
  const hasLandscape = bands.has('ocean') || bands.has('mountains') || bands.has('snow') || bands.has('aurora');

  for (let x = 0; x < WIDTH; x++) {
    const ridge = 6 + Math.round(2 * Math.cos(x / 3.4 + seed) + 1.4 * Math.sin(x * .49 + seed));
    for (let y = 0; y < HEIGHT; y++) {
      const grain = noise(x, y, seed);
      if (bands.has('candy')) put(x, y, (x + y + seed) % 8 < 4 ? bands.get('candy') : 0xffe5d6);
      if (bands.has('stars') && grain > .94) put(x, y, dim(bands.get('stars'), grain > .985 ? 1 : .62));
      if (bands.has('aurora')) {
        const glow = Math.abs(y - 4 - 2.2 * Math.sin(x / 6 + seed));
        if (glow < 2.7) put(x, y, dim(bands.get('aurora'), 1 - glow / 3.6));
      }
      if (bands.has('mountains') && y >= ridge) put(x, y, dim(bands.get('mountains'), y === ridge ? 1 : .7));
      if (bands.has('fire') && 11 - y < 2 + Math.sin(x / 3 + seed) * 2 + noise(x, 3, seed) * 4) {
        put(x, y, dim(bands.get('fire'), Math.max(.3, 1 - (11 - y) / 8)));
      }
      if (bands.has('ocean') && y >= ground) {
        put(x, y, dim(bands.get('ocean'), grain > .78 ? 1 : .73 - (y - ground) * .08));
      }
      if (bands.has('snow')) {
        const color = bands.get('snow');
        if (y === 11) put(x, y, dim(color, .55));
        else if (grain > .963) put(x, y, color);
      }
    }
  }

  objects.forEach((item, index) => {
    const { type, color, side, name } = item;
    const sprite = promptSprites[type === 'moon' && name.startsWith('crescent') ? 'crescent' : type];
    const across = (index + .5) * WIDTH / objects.length;
    let center = side === 'left' ? Math.min(across, 9) : side === 'right' ? Math.max(across, 31) : across;
    if (objects.length === 1 && hasLandscape && skyObjects.has(type) && !side) center = 28;
    const left = Math.round(center - sprite[0].length / 2);
    let top = Math.floor((HEIGHT - sprite.length) / 2);
    if (hasLandscape && skyObjects.has(type)) top = 0;
    if (hasLandscape && !skyObjects.has(type)) top = ground - sprite.length + (type === 'boat' ? 2 : 1);
    if (type === 'fish' && bands.has('ocean')) top = HEIGHT - sprite.length;
    const bronze = type === 'rocket' ? 0xff9749 : 0xa76543;
    const glyphColors = { a: color, b: bronze, g: 0x6ed082, '#': color === 0 ? 0 : 0xe6e5f3 };
    sprite.forEach((row, y) => [...row].forEach((glyph, x) => {
      if (glyph !== '.') put(left + x, top + y, glyphColors[glyph]);
    }));
  });
  const background = prompt.toLowerCase().match(/\b(\w+) background\b/);
  if (background && Object.prototype.hasOwnProperty.call(promptColors, background[1])) {
    const color = promptColors[background[1]];
    for (let i = 0; i < SIZE; i++) if (frame[i] === 0) frame[i] = color;
  }
  return frame;
}

function chatArtPrompt(description, frameCount = 1, frameRate = 6) {
  if (frameCount > 1) {
    return [
      'Create a looping pixel-art animation with exactly ' + frameCount + ' frames for the Govee H6811 Net Lights. Each frame is 40 columns wide by 12 rows tall.',
      'Netlight Studio will turn your JSON into a GIF at ' + frameRate + ' frames per second. Return only an animation JSON object with "palette", "background", and "frames".',
      'Map up to 12 letters A–L to #RRGGBB hex colors in "palette". A dot turns an LED off.',
      'Draw with horizontal runs of pixels written as [x,y,"pixels"]. Coordinates are zero-based from the top-left. Keep x between 0 and 39, y between 0 and 11, and x + string length at most 40. Use only palette letters and dots in each run. Example: [5,3,"AA.B"] draws four pixels starting at column 5, row 3.',
      'Use "background" for static runs, or set it to []. Every frame starts from that background. Put exactly ' + frameCount + ' arrays of runs in "frames", in playback order. Redraw each moving object wherever it appears, since frames do not carry over pixels.',
      'Use bold silhouettes. Change the position, pose, or lighting across frames so the requested motion is visible. If a character walks across the display, move it across the grid and alternate its stride. Make the last frame lead naturally into the first without duplicating it.',
      'Before returning the JSON, count the entries in "frames" and verify there are exactly ' + frameCount + '. Check that every run fits the display and every letter is in the palette.',
      'Scene and motion: ' + JSON.stringify(description)
    ].join('\n');
  }

  return [
    'Create one pixel-art frame for a Govee LED display, 40 columns wide by 12 rows tall.',
    'Use bold silhouettes. A dot means an off LED. Use up to 12 letters from A to L for lit colors.',
    'Return only a JSON object with "palette" mapping each used letter to a #RRGGBB hex color, and "rows" containing exactly 12 strings of exactly 40 characters each.',
    'Check the row count and lengths before answering. Put row 1 at the top. Do not add a border or use any other symbols.',
    'Scene description: ' + JSON.stringify(description)
  ].join('\n');
}

function loadPromptArt(input) {
  const cleaned = input.trim().replace(/^`{3}(?:json)?\s*/i, '').replace(/\s*`{3}$/, '');
  const art = JSON.parse(cleaned);
  if (!art?.palette || Array.isArray(art.palette) || typeof art.palette !== 'object') {
    throw new Error('Pixel data must include a color palette.');
  }
  const palette = new Map([['.', 0]]);
  for (const [letter, color] of Object.entries(art.palette)) {
    if (!/^[A-L]$/.test(letter) || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
      throw new Error('Use letters A–L and six-digit hex colors in the palette.');
    }
    palette.set(letter, parseInt(color.slice(1), 16));
  }
  const getColor = letter => {
    if (!palette.has(letter)) throw new Error('The pixel data uses a letter missing from the palette.');
    return palette.get(letter);
  };

  if (!Object.hasOwn(art, 'frames')) {
    if (!Array.isArray(art.rows) || art.rows.length !== HEIGHT ||
        !art.rows.every(row => typeof row === 'string' && /^[.A-L]{40}$/.test(row))) {
      throw new Error('Pixel data must contain 12 rows of 40 characters each.');
    }
    return [[...art.rows.join('')].map(getColor)];
  }

  if (!Array.isArray(art.frames) || art.frames.length < 2 || art.frames.length > LIMIT) {
    throw new Error('An animation must contain 2 to ' + LIMIT + ' frames.');
  }

  function drawRuns(frame, runs, label) {
    if (!Array.isArray(runs)) throw new Error(label + ' must contain an array of pixel runs.');
    for (const run of runs) {
      if (!Array.isArray(run) || run.length !== 3) {
        throw new Error(label + ' must use [x, y, "pixels"] runs.');
      }
      const [x, y, pixels] = run;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || y >= HEIGHT ||
          typeof pixels !== 'string' || !/^[.A-L]+$/.test(pixels) || x + pixels.length > WIDTH) {
        throw new Error(label + ' has an invalid run. Use dots or A–L and stay inside the 40 × 12 display.');
      }
      for (let i = 0; i < pixels.length; i++) frame[y * WIDTH + x + i] = getColor(pixels[i]);
    }
    return frame;
  }

  const background = drawRuns(Array(WIDTH * HEIGHT).fill(0), art.background, 'The background');
  return art.frames.map((runs, index) => drawRuns(background.slice(), runs, 'Frame ' + (index + 1)));
}
