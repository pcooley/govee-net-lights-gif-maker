'use strict';

const ANIMATION_FORMAT = 'netlight-studio-animation';
const ANIMATION_WRITE_VERSION = 2;
// Legacy frames can be much larger than compact recipes. Keep separate, bounded readers.
const LEGACY_ART_LIMITS = Object.freeze({ bytes: 4000000, runs: 65536, pixels: 1000000, expanded: 240000 });

function promptArtSchema(frameCount, cap = 12) {
  const properties = {
    palette: {
      type: 'object',
      maxProperties: cap,
      propertyNames: { pattern: '^[A-L]$' },
      additionalProperties: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$', minLength: 7, maxLength: 7 }
    }
  };
  const count = length => ({ minItems: length, maxItems: length });
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    additionalProperties: false,
    properties
  };

  if (frameCount > 1) {
    const runs = { type: 'array', items: { $ref: '#/$defs/run' } };
    properties.background = runs;
    properties.frames = { type: 'array', ...count(frameCount), items: runs };
    schema.$defs = {
      run: {
        type: 'array',
        ...count(3),
        prefixItems: [
          { type: 'integer', minimum: 0, maximum: WIDTH - 1 },
          { type: 'integer', minimum: 0, maximum: HEIGHT - 1 },
          { type: 'string', minLength: 1, maxLength: WIDTH, pattern: '^[.A-L]+(?![\\s\\S])' }
        ],
        items: false
      }
    };
  } else {
    properties.rows = {
      type: 'array',
      ...count(HEIGHT),
      items: { type: 'string', minLength: WIDTH, maxLength: WIDTH, pattern: '^[.A-L]{' + WIDTH + '}$' }
    };
  }
  schema.required = Object.keys(properties);
  return schema;
}

function chatArtPrompt(description, frameCount = 1, frameRate = 6, linkBase = '', plan, writerVersion = ANIMATION_WRITE_VERSION) {
  if (plan && frameCount > 1) {
    frameCount = plan.total;
    frameRate = plan.rate;
  }
  const animated = frameCount > 1;
  const fileDelivery = animated && plan?.delivery === 'file';
  const compact = animated && writerVersion === 2 && (!linkBase || fileDelivery);
  const directions = animated ? [
    'Create a looping pixel-art animation with exactly ' + frameCount + ' frames for a Govee ' + modelId + ' LED display. The ' + gridLabel() + ' display plays at ' + frameRate + ' frames per second.',
    'Draw horizontal runs as [x,y,"pixels"], measured from the top-left at (0,0). For example, [5,3,"AA.B"] draws four pixels starting at column 5, row 3.',
    'Put static art in "background" or use []. Each frame starts from that background. Redraw moving objects in every frame where they appear. Use [] for a frame that intentionally shows only the background.',
    'Use one clear action that reads at the playback speed. For a walking character, move it across the grid and alternate its stride. Make the last pose lead back into the first without duplicating it.',
    'If it helps the scene, scroll an object or scenery horizontally or vertically and wrap it around the grid. As pixels leave one edge, draw them at the opposite edge in the same frame. Split horizontal runs at the left or right edge and keep all coordinates within the grid. Match the motion across the last-to-first frame transition.'
  ] : [
    'Create one pixel-art image for a Govee ' + modelId + ' LED display with ' + WIDTH + ' columns and ' + HEIGHT + ' rows.',
    'Put the rows in top-to-bottom order. Each row must have exactly ' + WIDTH + ' characters.'
  ];

  if (plan && animated) {
    directions.splice(2);
    directions.push(
      'Use one action at a time. Stage distinct beats with consistent characters. Follow the specified motion choices.',
      'Only pixels identical throughout the story belong in background. Redraw everything else in each frame. Clip entering and exiting characters. Only looping scenery may wrap.',
      'Use these inclusive frame ranges. Keep all direction outside the output JSON.',
      ...plan.segments.map(segment => {
        const range = segment.count ? 'Frames ' + segment.first + '–' + segment.last : 'Between beats (no extra frames)';
        return range + ' — ' + segment.label + (segment.text ? ' — ' + JSON.stringify(segment.text) : '');
      }),
      ...(plan.notes || []),
      'Infer unspecified beats from the overall idea. Finish ready to loop into frame 1.'
    );
  }

  if (compact) {
    // Replace literal-frame instructions rather than mixing two contracts.
    directions.splice(1, 1);
    for (let i = directions.length - 1; i >= 0; i--) if (directions[i].startsWith('Put static art in') || directions[i].startsWith('If it helps the scene')) directions.splice(i, 1);
    const redraw = directions.findIndex(line => line.startsWith('Only pixels identical'));
    if (redraw >= 0) directions[redraw] = 'Only pixels identical throughout the story belong in background. Use sprites and tracks for everything that changes. Clip characters; wrap only looping scenery.';
    for (let i = 0; i < directions.length; i++) directions[i] = directions[i].replace('Redraw changing pixels in every frame.', 'Describe changing pixels with sprite tracks.');
    directions.push(
      'Use format "netlight-studio-animation" and numeric version 2. Define rectangular sprite rows once, then reuse them in tracks. Do not enumerate frames or add a frames field.',
      'background contains static [x,y,"pixels"] runs. Sprite dots are transparent by default; transparent:false makes dots erase to off. Later tracks paint over earlier tracks. Each frame starts fresh from background.',
      'Track from/to are 1-based inclusive active frames. keys are [frame,x,y,"spriteName"], strictly increasing, starting at from. Coordinates are integer top-left positions and may be off-screen; the renderer clips automatically.',
      'interpolation defaults to step: hold each key until the next. linear interpolates x/y with Math.round (half toward positive infinity). Sprite poses always switch exactly at key frames. After the final key, hold until to. Missing active ranges show no object.',
      'Optional period repeats only that track’s key sequence, resetting every period frames from from; keys must fit the first period. Choose a seamless final-to-first movement yourself. No implicit extra endpoint frame.',
      'Optional mirror flips horizontally before turn (0,90,180,270 degrees clockwise). The transformed bounding box starts at x,y. Use separately drawn poses for other angles or zoom; no executable expressions.',
      'Optional groups define shared motion keys [frame,x,y] starting at frame 1; a track group names one group. Offsets add to track positions. Optional camera uses the same motion keys and subtracts its position from all sprites, not background. Use independently moving groups for parallax.',
      'wrap defaults to none; x, y or both wraps only the chosen axes using display dimensions. Keep characters clipped unless specifically requested otherwise.',
      'Limits: 256 KiB input, 64 sprites, each at most 96 by 96, 16384 total sprite pixels, 128 tracks, 16 groups, 120 keys per motion, coordinates -4096 to 4096, 2000000 total rendering pixel visits. Keep the scene well below these limits.'
    );
  }

  return [
    fileDelivery ? 'If your chat can create downloadable files, create animation.json containing exactly one complete JSON object matching the schema below, without Markdown fences, and return its download link. If file creation is unavailable, return the complete JSON object in one fenced JSON code block instead. Never return a placeholder or invent a download link.' :
    linkBase && !compact ? animationLinkInstructions(linkBase, frameCount, frameRate) :
    'Return exactly one complete JSON object in a single fenced JSON code block. Put no text before or after the block. Inside, use double-quoted JSON strings and include every required entry.',
    ...directions,
    'Think of the ' + gridLabel() + ' grid as a low-resolution 8-bit display seen from across the street. Use chunky silhouettes, a few bold contrasting colors, and open space around the main subject. Skip fine texture and tiny details.',
    'Make the main subject large enough to recognize immediately. Keep its defining silhouette clear and its important parts connected. Use bold contrast and generous open space instead of tiny decoration.',
    animated
      ? 'Within the requested scene and motion settings, choose expressive actions such as cheerfully waving, gently bobbing, softly glowing, or playfully bouncing only when they fit. Use one readable action at a time. These examples are optional and do not add beats or override holds, camera choices, timing, or the user’s idea.'
      : 'Choose an expressive pose, cozy colors, or a softly glowing accent when it fits the user’s idea. Show the feeling through a bold pose and clear shapes that read in one still image.',
    plan ? 'Follow the chosen personality and motion settings. Keep each beat readable.' : 'Give people one easy-to-spot reason to smile, such as a cheerful pose, a cozy glow, or a small playful surprise that fits the scene. Follow any mood the user requests.',
    compact
      ? 'Use only dots and letters A–L as pixels. Background dots turn LEDs off. Sprite dots are transparent unless their track sets transparent:false, which erases to off. Define every used letter in "palette" with a six-digit #RRGGBB color.'
      : 'A dot turns an LED off. Use only dots and letters A–L as pixels. Define every used letter in "palette" with a six-digit #RRGGBB color.',
    'The JSON object must match this schema. Do not include comments, trailing commas, or placeholders.',
    JSON.stringify(compact ? compactArtSchema(frameCount, WIDTH, HEIGHT, plan?.cap) : promptArtSchema(frameCount, plan?.cap), null, 2),
    fileDelivery ? 'Before sending, parse the exact contents of animation.json (or the fallback JSON block), validate against the schema, and fix failures before returning the complete file or fallback JSON.' :
    'Before sending, parse the exact contents of the code block and check it against the schema if you can run a validator. Otherwise check each required field and count manually. Fix any failures and recheck the final block.',
    compact ? 'Check frameCount, rectangular sprite rows, palette references, increasing key frames and active ranges. Frame references start at 1. Check clipping, full exits, scene boundaries, total duration and the last-to-first transition. Return every required field.' : animated
      ? 'Count the actual frame arrays and verify every [x,y,"pixels"] has three values. For every run, verify x + pixels.length ≤ ' + WIDTH + '. Fill in every frame explicitly, even when a pose repeats. For a long animation, move shared pixels into the background and use fewer runs rather than omitting frames.'
      : 'Count all ' + HEIGHT + ' rows and verify that each contains exactly ' + WIDTH + ' pixels.',
    'Check that every pixel letter exists in the palette and that pixel strings contain no whitespace. Resolve any placeholders and confirm the JSON closes with all brackets and braces balanced.',
    (animated ? 'Scene and motion: ' : 'Scene description: ') + JSON.stringify(description)
  ].join('\n');
}

function findFencedJson(input) {
  const fences = [...input.matchAll(/^ {0,3}```[^\r\n]*$/gm)];
  if (fences.length !== 2 || !/^ {0,3}```(?:json)?[ \t]*$/i.test(fences[0][0]) ||
      !/^ {0,3}```[ \t]*$/.test(fences[1][0])) return null;
  const start = fences[0].index;
  const end = fences[1].index + fences[1][0].length;
  const payload = input.slice(start + fences[0][0].length, fences[1].index).trim();
  return { payload, standalone: start === 0 && end === input.length };
}

function findMissingFrameBracket(input) {
  const trimmed = input.trim();
  const fenced = findFencedJson(trimmed);
  const payload = fenced?.standalone ? fenced.payload : trimmed;
  const boundary = /(\]\s*\]\s*),\s*\[\s*null\s*\]\s*,\s*(\[\s*\d+\s*,\s*\d+\s*,\s*"[.A-L]+"\s*\])/;
  const match = boundary.exec(payload);
  if (!match) return '';

  // Confirm the suggested edit produces a valid animation before diagnosing the boundary.
  try {
    loadPromptArt(payload.replace(boundary, '$1,[$2'));
  } catch {
    return '';
  }
  return 'Remove the stray [null] and add an opening [ before ' + match[2] +
    '. Each frame must be an array of [x, y, "pixels"] runs.';
}

function loadPromptArt(input, width = WIDTH, height = HEIGHT) {
  if (new TextEncoder().encode(input).length > LEGACY_ART_LIMITS.bytes) throw new Error('Animation JSON exceeds the 4 MB input limit.');
  const trimmed = input.trim();
  const fenced = findFencedJson(trimmed);
  const cleaned = fenced?.standalone ? fenced.payload : trimmed;
  const art = JSON.parse(cleaned);
  const version = identifyAnimationVersion(art);
  if (version === 2) {
    if (new TextEncoder().encode(cleaned).length > COMPACT_LIMITS.bytes) throw new Error('Compact v2 $: input exceeds 256 KiB.');
    return renderCompactArt(art, width, height);
  }
  return readLegacyArt(art, width, height);
}

function identifyAnimationVersion(art) {
  if (!art || typeof art !== 'object' || Array.isArray(art)) throw Error('Choose a complete animation JSON object.');
  const named = Object.hasOwn(art, 'format'), versioned = Object.hasOwn(art, 'version');
  if (art.format === 'netlight-studio-project' || Object.hasOwn(art, 'project') && Object.hasOwn(art, 'model')) {
    throw Error('This is a project backup. Use Recent projects → Import project JSON.');
  }
  if (Object.hasOwn(art, 'animation') && Object.hasOwn(art, 'model')) throw Error('This JSON wraps an animation with settings. Import only its animation object, and select the matching display and speed first.');
  if (named && art.format !== ANIMATION_FORMAT) throw Error('Unsupported animation format. Update Netlight Studio or choose an animation JSON file.');
  if (named && !versioned) throw Error('The animation format is missing its version. Ask your AI to include the complete format header.');
  if (versioned) {
    if (!Number.isInteger(art.version) || ![1, 2].includes(art.version) || art.version === 1 && !named) {
      throw Error('Unsupported animation version. Update Netlight Studio and try again; your current project is unchanged.');
    }
    if (art.version === 1 && (!art.palette || Object.hasOwn(art, 'frames') === Object.hasOwn(art, 'rows') || Object.keys(art).some(key => !['format','version','palette','background','frames','rows'].includes(key)))) throw Error('Animation data must contain a palette and exactly one of frames or rows.');
    return art.version;
  }
  if (!art.palette || Object.hasOwn(art, 'frames') === Object.hasOwn(art, 'rows')) throw Error('Pixel data must include a palette and either frames or rows.');
  return 1;
}

function readLegacyArt(art, width, height) {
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
    if (!Array.isArray(art.rows) || art.rows.length !== height ||
        !art.rows.every(row => typeof row === 'string' && row.length === width && !/[^.A-L]/.test(row))) {
      throw new Error('Pixel data must contain ' + height + ' rows of ' + width + ' characters each.');
    }
    return [[...art.rows.join('')].map(getColor)];
  }

  if (!Array.isArray(art.frames) || art.frames.length < 2 || art.frames.length > LIMIT) {
    throw new Error('An animation must contain 2 to ' + LIMIT + ' frames.');
  }
  if (width * height * art.frames.length > LEGACY_ART_LIMITS.expanded) throw Error('Animation exceeds the expanded pixel limit.');
  let runCount = 0, runPixels = 0;

  function drawRuns(frame, runs, label) {
    if (!Array.isArray(runs)) throw new Error(label + ' must contain an array of pixel runs.');
    for (const [index, run] of runs.entries()) {
      if (++runCount > LEGACY_ART_LIMITS.runs) throw Error('Legacy animation exceeds the 65536-run limit.');
      if (!Array.isArray(run) || run.length !== 3) {
        throw new Error(label + ', run ' + (index + 1) + ' must be a [x, y, "pixels"] array.');
      }
      const [x, y, pixels] = run;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || y >= height ||
          typeof pixels !== 'string' || !/^[.A-L]+$/.test(pixels) || x + pixels.length > width) {
        throw new Error(label + ' has an invalid run. Use dots or A–L and stay inside the ' + (width + ' × ' + height) + ' display.');
      }
      runPixels += pixels.length;
      if (runPixels > LEGACY_ART_LIMITS.pixels) throw Error('Legacy animation exceeds the 1000000 run-pixel limit.');
      for (let i = 0; i < pixels.length; i++) frame[y * width + x + i] = getColor(pixels[i]);
    }
    return frame;
  }

  const background = drawRuns(Array(width * height).fill(0), art.background, 'The background');
  return art.frames.map((runs, index) => drawRuns(background.slice(), runs, 'Frame ' + (index + 1)));
}

// Export the highest supported lossless representation that fits its budgets.
// Dense edited timelines may need the literal reader; never discard colors/frames.
function writeAnimationArt(frames, width, height, olderApps = false) {
  if (!Array.isArray(frames) || !frames.length || frames.length > 120 ||
      frames.some(frame => !Array.isArray(frame) || frame.length !== width * height ||
        frame.some(color => !Number.isInteger(color) || color < 0 || color > 0xFFFFFF))) throw Error('Cannot export an invalid timeline.');
  const palette = {}, letters = new Map([[0, '.']]);
  for (const frame of frames) for (const color of frame) if (!letters.has(color)) {
    if (letters.size > 12) throw Error('Animation JSON supports up to 12 colors. Download project JSON to preserve this full-color project.');
    const key = String.fromCharCode(64 + letters.size);
    letters.set(color, key); palette[key] = '#' + color.toString(16).padStart(6, '0');
  }
  const grids = frames.map(frame => frame.map(color => letters.get(color)));
  const shared = grids[0].map((pixel, i) => grids.every(frame => frame[i] === pixel) ? pixel : '.');
  const runs = grid => {
    const result = [];
    for (let y = 0; y < height; y++) {
      const row = grid.slice(y * width, (y + 1) * width).join('');
      for (const match of row.matchAll(/[^.]+/g)) result.push([match.index, y, match[0]]);
    }
    return result;
  };
  const variable = grids.map(frame => frame.map((pixel, i) => shared[i] !== '.' ? '.' : pixel));
  const literal = frames.length === 1 ? { palette, rows: grids[0].join('').match(new RegExp('.{' + width + '}', 'g')) } :
    { palette, background: runs(shared), frames: variable.map(runs) };
  if (olderApps) return literal;
  if (frames.length > 1) {
    const recipe = { format: ANIMATION_FORMAT, version: 2, palette, frameCount: frames.length, background: runs(shared), sprites: {}, tracks: [] };
    const names = new Map();
    let active;
    variable.forEach((frame, i) => {
      const points = frame.flatMap((p, index) => p === '.' ? [] : [index]);
      if (!points.length) { active = null; return; }
      const xs = points.map(p => p % width), ys = points.map(p => Math.floor(p / width));
      const x = Math.min(...xs), y = Math.min(...ys), right = Math.max(...xs), bottom = Math.max(...ys);
      const rows = [];
      for (let sy = y; sy <= bottom; sy++) rows.push(frame.slice(sy * width + x, sy * width + right + 1).join(''));
      const signature = rows.join('\n');
      if (!names.has(signature)) {
        const key = 'pose' + names.size; names.set(signature, key); recipe.sprites[key] = rows;
      }
      const key = [i + 1, x, y, names.get(signature)];
      if (!active) { active = { from: i + 1, to: i + 1, keys: [key] }; recipe.tracks.push(active); }
      else {
        const previous = active.keys.at(-1);
        if (key.slice(1).some((value, j) => value !== previous[j + 1])) active.keys.push(key);
        active.to = i + 1;
      }
    });
    try { renderCompactArt(recipe, width, height); return recipe; } catch {
      // The literal adapter preserves timelines that exceed sprite/recipe budgets.
    }
  }
  const result = { format: ANIMATION_FORMAT, version: 1, ...literal };
  loadPromptArt(JSON.stringify(result), width, height);
  return result;
}
