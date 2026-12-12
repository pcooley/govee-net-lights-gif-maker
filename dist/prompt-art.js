'use strict';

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
