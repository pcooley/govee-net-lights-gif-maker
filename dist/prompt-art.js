'use strict';

const ART_IMPORT_LIMITS = Object.freeze({ bytes: 262144, runs: 16384, pixels: 240000 });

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

function chatArtPrompt(description, frameCount = 1, frameRate = 6, linkBase = '', plan) {
  if (plan && frameCount > 1) {
    frameCount = plan.total;
    frameRate = plan.rate;
  }
  const animated = frameCount > 1;
  const compact = animated && plan?.format === 'compact';
  const fileDelivery = animated && plan?.delivery === 'file';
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
    const redraw = directions.findIndex(line => line.startsWith('Only pixels identical'));
    if (redraw >= 0) directions[redraw] = 'Only pixels identical throughout the story belong in background. Use sprites and tracks for everything that changes. Clip characters; wrap only looping scenery.';
    for (let i = 0; i < directions.length; i++) directions[i] = directions[i].replace('Redraw changing pixels in every frame.', 'Describe changing pixels with sprite tracks.');
    directions.push(
      'Use animation interchange version 2. Define rectangular sprite rows once, then reuse them in tracks. Do not enumerate frames or add a frames field.',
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
    fileDelivery
      ? 'Before sending, parse the exact contents of animation.json (or the fallback JSON block) and validate the schema, frame count and pixel bounds if you can run code. Otherwise check each required field and count manually. Fix failures before returning the file or complete fallback JSON.'
      : 'Before sending, parse the exact contents of the code block and check it against the schema if you can run a validator. Otherwise check each required field and count manually. Fix any failures and recheck the final block.',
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
  if (new TextEncoder().encode(input).length > ART_IMPORT_LIMITS.bytes) throw new Error('Animation JSON exceeds 256 KiB. Use a smaller animation or the compact format.');
  const trimmed = input.trim();
  const fenced = findFencedJson(trimmed);
  const cleaned = fenced?.standalone ? fenced.payload : trimmed;
  const art = JSON.parse(cleaned);
  if (art && Object.hasOwn(art, 'project') && Object.hasOwn(art, 'model')) {
    throw new Error('This is a project backup. Use Recent projects → Import project JSON.');
  }
  if (art && Object.hasOwn(art, 'animation') && Object.hasOwn(art, 'model')) {
    throw new Error('This JSON wraps an animation with settings. Import only its animation object, and select the matching display and speed first.');
  }
  if (art && Object.hasOwn(art, 'version')) {
    if (art.version !== 2) throw new Error('Unsupported animation version. Use compact version 2 or the original unversioned palette/background/frames format.');
    if (new TextEncoder().encode(cleaned).length > COMPACT_LIMITS.bytes) throw new Error('Compact v2 $: input exceeds 256 KiB.');
    return renderCompactArt(art, width, height);
  }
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
  if (width * height * art.frames.length > ART_IMPORT_LIMITS.pixels) throw new Error('Animation exceeds the expanded pixel limit.');

  let runCount = 0;
  let runPixels = 0;

  function drawRuns(frame, runs, label) {
    if (!Array.isArray(runs)) throw new Error(label + ' must contain an array of pixel runs.');
    for (const [index, run] of runs.entries()) {
      if (++runCount > ART_IMPORT_LIMITS.runs) throw new Error('Animation exceeds the 16384 pixel-run limit.');
      if (!Array.isArray(run) || run.length !== 3) {
        throw new Error(label + ', run ' + (index + 1) + ' must be a [x, y, "pixels"] array.');
      }
      const [x, y, pixels] = run;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || y >= height ||
          typeof pixels !== 'string' || !/^[.A-L]+$/.test(pixels) || x + pixels.length > width) {
        throw new Error(label + ' has an invalid run. Use dots or A–L and stay inside the ' + (width + ' × ' + height) + ' display.');
      }
      runPixels += pixels.length;
      if (runPixels > ART_IMPORT_LIMITS.pixels) throw new Error('Animation exceeds the 240000 run-pixel limit.');
      for (let i = 0; i < pixels.length; i++) frame[y * width + x + i] = getColor(pixels[i]);
    }
    return frame;
  }

  const background = drawRuns(Array(width * height).fill(0), art.background, 'The background');
  return art.frames.map((runs, index) => drawRuns(background.slice(), runs, 'Frame ' + (index + 1)));
}
