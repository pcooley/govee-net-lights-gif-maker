'use strict';

const WIDTH = 40;
const HEIGHT = 12;
const SIZE = WIDTH * HEIGHT;
const LIMIT = 120;
const STORAGE = 'netlight-studio-h6811-v1';
const $ = id => document.getElementById(id);
const canvas = $('canvas');
const context = canvas.getContext('2d');
const colors = [
  ['Lime', 0xb5f585], ['Green', 0x30c984], ['Teal', 0x238a76],
  ['Blue', 0x409efa], ['Lavender', 0xb19aff], ['Pink', 0xef72a1],
  ['Red', 0xff5659], ['Orange', 0xffa044], ['White', 0xfff1d2]
];
const EVERGREEN_PROFILE = 'h6811-evergreen';
const treeColors = [
  { source: 0x1b766c, corrected: 0x2b7632, originalPreview: 0x248b9b, correctedPreview: 0x367e4e },
  { source: 0x2fac85, corrected: 0x47ac3e, originalPreview: 0x3bc6cb, correctedPreview: 0x61bd72 },
  { source: 0xd0ebff, corrected: 0xe4ebee, originalPreview: 0xceebff, correctedPreview: 0xeaeee8 }
];
const cssColor = color => '#' + color.toString(16).padStart(6, '0');
const empty = () => new Array(SIZE).fill(0);
const offset = (x, y) => y * WIDTH + x;
const inside = (x, y) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
const noise = (x, y, seed) => {
  const number = Math.sin(x * 127.1 + y * 311.7 + seed * 31.9) * 43758.5453;
  return number - Math.floor(number);
};

function generate(theme, seed) {
  const frame = empty();
  function put(x, y, color) {
    if (inside(x, y)) frame[offset(x, y)] = color;
  }
  const palettes = {
    aurora: [0x185b50, 0x21a477, 0x77e49a, 0xb6f4aa],
    fire: [0x51182b, 0xa92936, 0xf45336, 0xffa044, 0xffd874],
    candy: [0xcc2b45, 0xff576b, 0xffebcb, 0xfff5e4]
  };
  for (let x = 0; x < WIDTH; x++) {
    const wave = 4 + Math.sin(x / 5 + seed * .6) * 1.9 + Math.sin(x / 3 - .7) * .9;
    const ridge = Math.min(12, 9 + Math.round(Math.sin(x / 4 + seed) * 2 + Math.cos(x / 2.9)));
    for (let y = 0; y < HEIGHT; y++) {
      const speckle = noise(x, y, seed);
      if (theme === 'aurora') {
        const distance = Math.abs(y - wave);
        if (distance < 2.8 && ridge > y) {
          const shade = Math.max(0, Math.min(3, Math.floor(3.5 - distance + speckle * .4)));
          put(x, y, palettes.aurora[shade]);
        } else if (y >= ridge) {
          put(x, y, y === ridge ? 0x27365b : 0x171e36);
        } else if (speckle > .967) {
          put(x, y, speckle > .988 ? 0xe6deff : 0x7859b4);
        }
      }
      if (theme === 'snow' && (y === 11 || speckle > .955)) put(x, y, y === 11 ? 0x4389b2 : 0xd0ebff);
      if (theme === 'stars' && speckle > .865) put(x, y, speckle > .965 ? 0xffedb2 : speckle > .915 ? 0xbda6ff : 0x5370ca);
      if (theme === 'candy') {
        const stripe = (x + y + seed) % 10;
        put(x, y, palettes.candy[stripe < 4 ? Number(stripe > 0) : stripe === 4 || stripe === 9 ? 2 : 3]);
      }
      if (theme === 'fire') {
        const height = 3 + Math.sin(x / 3 + seed) * 2 + noise(x, 0, seed) * 4;
        const level = (HEIGHT - y - 1) / height;
        if (level < 1) put(x, y, palettes.fire[Math.min(4, Math.floor((1 - level) * 5))]);
        else if (level < 1.5 && speckle > .91) put(x, y, 0xef6a3d);
      }
    }
  }
  if (theme === 'aurora') {
    const moon = 28 + seed % 5;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]]) {
      put(moon + dx, dy, dy === 2 ? 0xc2a4e9 : 0xf7e5d3);
    }
  }
  if (theme === 'snow') {
    for (let center = 3 + seed % 4; center < WIDTH; center += 9) {
      const top = 2 + Math.floor(noise(center, 1, seed) * 4);
      for (let y = top; y < 10; y++) {
        const span = Math.floor((y - top) / 2);
        for (let dx = -span; dx <= span; dx++) put(center + dx, y, y === top ? 0xeef9ff : (dx < 0 ? 0x1b766c : 0x2fac85));
      }
      put(center, 10, 0x9d5746);
    }
  }
  if (theme === 'pumpkin') {
    const rows = ['...g.....', '..ooooo..', '.ooooooo.', 'oo.ooo.oo', 'ooooooooo', 'oo.....oo', '.oo.o.oo.', '..ooooo..'];
    for (let start = 2 + seed % 3; start <= 31; start += 12) {
      rows.forEach((row, y) => [...row].forEach((pixel, x) => {
        if (pixel !== '.') put(start + x, y + 2, pixel === 'g' ? 0x53a658 : y % 3 === 1 ? 0xf99334 : 0xff6c25);
      }));
    }
  }
  return frame;
}

function dim(color, amount) {
  return (Math.round((color >> 16) * amount) << 16) |
    (Math.round(((color >> 8) & 255) * amount) << 8) |
    Math.round((color & 255) * amount);
}

function replaceTreeColor(color, replacements) {
  if (replacements.has(color)) return replacements.get(color);
  if (!color) return 0;
  // Carry the correction through pulse and twinkle frames that scale a swatch.
  const channels = value => [value >> 16, (value >> 8) & 255, value & 255];
  const current = channels(color);
  const peak = Math.max(...current);
  for (const [source, replacement] of replacements) {
    const reference = channels(source);
    const ratio = peak / Math.max(...reference);
    if (ratio < .25 || ratio >= 1) continue;
    if (current.every((value, index) => Math.abs(value - Math.round(reference[index] * ratio)) <= 1)) {
      return dim(replacement, ratio);
    }
  }
  return color;
}

const compensatedColors = new Map(treeColors.map(swatch => [swatch.source, swatch.corrected]));
const estimatedColors = new Map(treeColors.flatMap(swatch => [
  [swatch.source, swatch.originalPreview],
  [swatch.corrected, swatch.correctedPreview]
]));

function motion(base, effect) {
  const length = effect === 'scroll' ? WIDTH : HEIGHT;
  return Array.from({ length }, (_, step) => {
    const frame = base.map((color, index) => {
      if (effect === 'scroll') return base[offset((index % WIDTH + step) % WIDTH, Math.floor(index / WIDTH))];
      if (effect === 'pulse') return dim(color, .65 + .35 * Math.cos(step * Math.PI * 2 / length));
      if (effect === 'twinkle' && noise(index, 0, 7) > .78) {
        return dim(color, .73 + .27 * Math.cos((step / length + noise(index, 1, 7)) * Math.PI * 2));
      }
      return color;
    });
    if (effect === 'snow') {
      for (let x = 0; x < WIDTH; x++) {
        if (noise(x, 0, 2) > .32) continue;
        const y = (Math.floor(noise(x, 1, 2) * HEIGHT) + step) % HEIGHT;
        const position = offset(x, y);
        if (!frame[position] || frame[position] < 0x283660) frame[position] = x % 3 === 0 ? 0xe0f4ff : 0x81a4cf;
      }
    }
    return frame;
  });
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE));
    const valid = saved && Array.isArray(saved.frames) && saved.frames.length > 0 && saved.frames.length <= LIMIT &&
      saved.frames.every(frame => Array.isArray(frame) && frame.length === SIZE &&
        frame.every(pixel => Number.isInteger(pixel) && pixel >= 0 && pixel <= 0xffffff));
    if (valid) return saved;
  } catch (_) {
    // A blocked or invalid browser store should not prevent editing.
  }
  return { frames: [generate('aurora', 1)], frameNames: ['Northern lights'], selected: 0, fps: 6 };
}

const project = restore();
let frames = project.frames;
let frameNames = frames.map((_, index) => {
  const name = Array.isArray(project.frameNames) && project.frameNames[index];
  return typeof name === 'string' ? name : '';
});
let selected = Number.isInteger(project.selected) && frames[project.selected] ? project.selected : 0;
let fps = [2, 4, 6, 8, 10, 12, 15, 20].includes(project.fps) ? project.fps : 6;
let exportProfile = project.exportProfile === EVERGREEN_PROFILE ? EVERGREEN_PROFILE : 'original';
let netPreview = false;
let tool = 'draw';
let ink = colors[0][1];
let grid = true;
let keyboard = null;
let pointer = null;
let playback = 0;
let playbackFrame = 0;
const history = [];
const current = () => frames[selected];
const announce = message => { $('status').textContent = message; };

function save(message) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify({ frames, frameNames, selected, fps, exportProfile }));
    announce(message || 'Edits are saved in this browser.');
  } catch (_) {
    announce((message ? message + ' ' : '') + 'Browser storage is unavailable.');
  }
}

function remember() {
  history.push({ frames: frames.map(frame => frame.slice()), frameNames: frameNames.slice(), selected });
  if (history.length > 30) history.shift();
}

function exportColor(color) {
  return exportProfile === EVERGREEN_PROFILE ? replaceTreeColor(color, compensatedColors) : color;
}

function paintCanvas(target, frame, scale, showGrid) {
  const ctx = target === canvas ? context : target.getContext('2d');
  ctx.fillStyle = '#090a0e';
  ctx.fillRect(0, 0, target.width, target.height);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const source = frame[offset(x, y)];
      const color = target === canvas && netPreview ? replaceTreeColor(exportColor(source), estimatedColors) : source;
      const pad = showGrid ? 1 : 0;
      if (color) {
        ctx.fillStyle = cssColor(color);
        ctx.fillRect(x * scale + pad, y * scale + pad, scale - 2 * pad, scale - 2 * pad);
      } else if (showGrid) {
        ctx.fillStyle = '#23252f';
        ctx.fillRect(x * scale + 8, y * scale + 8, 4, 4);
      }
    }
  }
}

function draw() {
  paintCanvas(canvas, frames[playback ? playbackFrame : selected], 20, grid && !playback);
  if (keyboard && !playback && document.activeElement === canvas) {
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.strokeRect(keyboard.x * 20 + 1, keyboard.y * 20 + 1, 18, 18);
  }
}

function refresh(reveal = false) {
  draw();
  $('speed').value = fps;
  $('export-profile').value = exportProfile;
  $('undo').disabled = !history.length;
  $('delete').disabled = frames.length === 1;
  $('delete-all').disabled = frames.length === 1 && !current().some(Boolean);
  $('add').disabled = $('duplicate').disabled = frames.length >= LIMIT;
  $('frame-count').textContent = frames.length === 1 ? '1 frame' : frames.length + ' frames';
  const strip = $('frames');
  while (strip.children.length > frames.length) strip.lastElementChild.remove();
  frames.forEach((frame, index) => {
    let button = strip.children[index];
    if (!button) {
      button = document.createElement('button');
      button.className = 'frame';
      button.type = 'button';
      const thumb = document.createElement('canvas');
      thumb.width = WIDTH;
      thumb.height = HEIGHT;
      thumb.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = 'Frame ' + (index + 1);
      button.append(thumb, label);
      button.addEventListener('click', () => {
        stop();
        selected = index;
        refresh();
        save();
      });
      strip.append(button);
    }
    button.setAttribute('aria-pressed', String(index === selected));
    paintCanvas(button.firstElementChild, frame, 1, false);
  });
  if (reveal) strip.children[selected].scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function stop() {
  if (!playback) return;
  clearInterval(playback);
  playback = 0;
  $('play').textContent = '▶ Play';
  $('play').setAttribute('aria-pressed', 'false');
  draw();
}

function play() {
  playbackFrame = selected;
  $('play').textContent = 'Ⅱ Pause';
  $('play').setAttribute('aria-pressed', 'true');
  playback = setInterval(() => {
    playbackFrame = (playbackFrame + 1) % frames.length;
    draw();
  }, 1000 / fps);
  draw();
}

function inkAt(x, y) {
  const frame = current();
  const start = offset(x, y);
  const replacement = tool === 'erase' ? 0 : ink;
  const old = frame[start];
  if (old === replacement) return;
  frame[start] = replacement;
  if (tool !== 'fill') return;
  const queue = [[x, y]];
  for (let i = 0; i < queue.length; i++) {
    const [px, py] = queue[i];
    for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]]) {
      if (!inside(nx, ny) || frame[offset(nx, ny)] !== old) continue;
      frame[offset(nx, ny)] = replacement;
      queue.push([nx, ny]);
    }
  }
}

function cell(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(WIDTH - 1, Math.floor((event.clientX - box.left) * WIDTH / box.width))),
    y: Math.max(0, Math.min(HEIGHT - 1, Math.floor((event.clientY - box.top) * HEIGHT / box.height)))
  };
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointer) return;
  stop();
  remember();
  keyboard = null;
  pointer = { id: event.pointerId, ...cell(event) };
  canvas.setPointerCapture(event.pointerId);
  inkAt(pointer.x, pointer.y);
  draw();
});
canvas.addEventListener('pointermove', event => {
  if (!pointer || event.pointerId !== pointer.id || tool === 'fill') return;
  const next = cell(event);
  const dx = next.x - pointer.x;
  const dy = next.y - pointer.y;
  const distance = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 1; i <= distance; i++) {
    inkAt(Math.round(pointer.x + dx * i / distance), Math.round(pointer.y + dy * i / distance));
  }
  Object.assign(pointer, next);
  draw();
});
function finishStroke(event) {
  if (!pointer || event.pointerId !== pointer.id) return;
  pointer = null;
  refresh();
  save();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, finishStroke);
}
canvas.addEventListener('blur', draw);
canvas.addEventListener('keydown', event => {
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!directions[event.key] && event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  stop();
  keyboard ||= { x: 0, y: 0 };
  if (directions[event.key]) {
    const [dx, dy] = directions[event.key];
    if (inside(keyboard.x + dx, keyboard.y + dy)) {
      keyboard.x += dx;
      keyboard.y += dy;
    }
    draw();
  } else {
    remember();
    inkAt(keyboard.x, keyboard.y);
    refresh();
    save();
  }
});

function change(message, edit, reveal = false) {
  stop();
  remember();
  edit();
  refresh(reveal);
  save(message);
}

function selectTool(nextTool) {
  tool = nextTool;
  document.querySelectorAll('[data-tool]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
  });
}
document.querySelectorAll('[data-tool]').forEach(button => {
  button.addEventListener('click', () => selectTool(button.dataset.tool));
});

function selectInk(color) {
  ink = color;
  $('color').value = cssColor(ink);
  $('color').parentElement.style.backgroundColor = colors.some(([, value]) => value === ink) ? '' : cssColor(ink);
  $('swatches').querySelectorAll('button').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(colors[index][1] === ink));
  });
  if (tool === 'erase') selectTool('draw');
}

colors.forEach(([name, color]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'swatch';
  button.title = name;
  button.setAttribute('aria-label', name);
  button.style.setProperty('--swatch', cssColor(color));
  button.addEventListener('click', () => selectInk(color));
  $('swatches').append(button);
});
$('color').addEventListener('input', event => selectInk(parseInt(event.target.value.slice(1), 16)));
selectInk(ink);

$('grid').addEventListener('click', () => {
  grid = !grid;
  $('grid').setAttribute('aria-pressed', String(grid));
  draw();
});

function undo() {
  if (!history.length) return;
  stop();
  const last = history.pop();
  frames = last.frames;
  frameNames = last.frameNames;
  selected = last.selected;
  refresh(true);
  save('Undid the last edit.');
}
$('undo').addEventListener('click', undo);
document.addEventListener('keydown', event => {
  const element = event.target;
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' &&
      !element.matches('input, select, textarea, [contenteditable]')) {
    event.preventDefault();
    undo();
  }
});

$('clear').addEventListener('click', () => change('Cleared the current frame.', () => {
  frames[selected] = empty();
  frameNames[selected] = '';
}));
let seed = Math.floor(Math.random() * 100000);
function promptFeedback(id, message, error = false) {
  const feedback = $(id);
  feedback.textContent = message;
  feedback.dataset.error = String(error);
}

function applyPromptFrame(frame, description, message) {
  change(message, () => {
    frames[selected] = frame;
    frameNames[selected] = description;
  });
}

document.querySelectorAll('[data-example]').forEach(button => {
  button.addEventListener('click', () => {
    $('art-prompt').value = button.dataset.example;
    promptFeedback('prompt-feedback', '');
    $('art-prompt').focus();
  });
});

$('prompt-form').addEventListener('submit', async event => {
  event.preventDefault();
  const description = $('art-prompt').value.trim();
  if (!description) {
    promptFeedback('prompt-feedback', 'Describe a scene or choose an example.', true);
    $('art-prompt').focus();
    return;
  }
  const subjects = findPromptSubjects(description);
  if (subjects.length) {
    applyPromptFrame(makePromptFrame(subjects, description, ++seed), description, 'Generated prompt art in the current frame.');
    const elements = [...new Set(subjects.map(subject => subject.name))];
    promptFeedback('prompt-feedback', 'Drew ' + elements.join(', ') + '. Use ChatGPT for custom art or motion.');
    return;
  }

  const button = $('generate-prompt');
  button.disabled = true;
  const target = current();
  const previousPixels = target.join();
  let session;
  try {
    if (typeof LanguageModel !== 'undefined' && await LanguageModel.availability() === 'available') {
      promptFeedback('prompt-feedback', 'Generating with your browser’s on-device model…');
      session = await LanguageModel.create();
      const [frame] = loadPromptArt(await session.prompt(chatArtPrompt(description)));
      if (current() === target && previousPixels === target.join()) {
        applyPromptFrame(frame, description, 'Generated prompt art in the current frame.');
        promptFeedback('prompt-feedback', 'On-device art is ready to edit.');
      } else {
        promptFeedback('prompt-feedback', 'The selected frame changed while generating. Generate again to apply art there.', true);
      }
      return;
    }
  } catch (_) {
    // The custom-art import remains available if the browser model fails.
  } finally {
    session?.destroy();
    button.disabled = false;
  }
  $('custom-art').open = true;
  promptFeedback('prompt-feedback', 'Try subjects like cats, rockets, or trees, or copy a ChatGPT prompt below.', true);
});

async function copyChatPrompt(frameCount) {
  const description = $('art-prompt').value.trim();
  if (!description) {
    promptFeedback('import-feedback', 'Describe your scene first.', true);
    $('art-prompt').focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(chatArtPrompt(description, frameCount, fps));
    const output = frameCount === 1 ? 'still-image' : frameCount + '-frame animation';
    promptFeedback('import-feedback', 'Copied the ' + output + ' prompt. Paste it into ChatGPT, then paste its JSON above.');
  } catch (_) {
    promptFeedback('import-feedback', 'Clipboard access is unavailable in this browser.', true);
  }
}

$('copy-art').addEventListener('click', () => copyChatPrompt(1));
$('copy-animation').addEventListener('click', () => copyChatPrompt(Number($('chat-frames').value)));

$('load-art').addEventListener('click', () => {
  try {
    const imported = loadPromptArt($('art-data').value);
    const description = $('art-prompt').value.trim();
    if (imported.length === 1) {
      applyPromptFrame(imported[0], description || 'Imported art', 'Loaded 40 × 12 art into the current frame.');
      promptFeedback('import-feedback', 'Art is ready to edit and animate.');
      return;
    }
    if (frames.length + imported.length - 1 > LIMIT) {
      throw new Error('This animation needs ' + (imported.length - 1) + ' more frame slots. The timeline holds up to ' + LIMIT + '.');
    }
    change('Loaded ' + imported.length + ' animation frames.', () => {
      frames.splice(selected, 1, ...imported);
      frameNames.splice(selected, 1, ...imported.map(() => description || 'Imported animation'));
    }, true);
    promptFeedback('import-feedback', 'Loaded ' + imported.length + ' frames at the selected frame. Play the timeline or export a GIF.');
  } catch (error) {
    const message = error instanceof SyntaxError ? 'Paste the complete JSON answer from ChatGPT.' : error.message;
    promptFeedback('import-feedback', message, true);
  }
});

$('generate').addEventListener('click', () => {
  const theme = $('theme');
  change('Generated art in the current frame.', () => {
    frames[selected] = generate(theme.value, ++seed);
    frameNames[selected] = theme.selectedOptions[0].textContent;
  });
});
$('animate').addEventListener('click', () => {
  const generated = motion(current(), $('effect').value);
  if (frames.length + generated.length - 1 > LIMIT) {
    announce('This effect needs ' + (generated.length - 1) + ' more frame slots. The timeline holds up to ' + LIMIT + '.');
    return;
  }
  change('Added ' + (generated.length - 1) + ' motion frames.', () => {
    frames.splice(selected, 1, ...generated);
    frameNames.splice(selected, 1, ...generated.map(() => frameNames[selected]));
  });
});
$('add').addEventListener('click', () => change('Added a blank frame.', () => {
  frames.splice(++selected, 0, empty());
  frameNames.splice(selected, 0, '');
}, true));
$('duplicate').addEventListener('click', () => change('Duplicated the current frame.', () => {
  const copy = current().slice();
  const name = frameNames[selected];
  frames.splice(++selected, 0, copy);
  frameNames.splice(selected, 0, name);
}, true));
$('delete').addEventListener('click', () => change('Deleted the selected frame.', () => {
  frames.splice(selected, 1);
  frameNames.splice(selected, 1);
  selected = Math.min(selected, frames.length - 1);
}, true));
$('delete-all').addEventListener('click', () => change('Deleted all frames. Use Undo to restore them.', () => {
  frames = [empty()];
  frameNames = [''];
  selected = 0;
}, true));
$('play').addEventListener('click', () => { if (playback) stop(); else play(); });
$('speed').addEventListener('change', event => {
  fps = Number(event.target.value);
  if (playback) {
    stop();
    play();
  }
  save();
});

$('export-profile').addEventListener('change', event => {
  exportProfile = event.target.value;
  draw();
  save(exportProfile === EVERGREEN_PROFILE ? 'GIF export will use H6811 Evergreen.' : 'GIF export will use the original RGB colors.');
});

$('net-preview').addEventListener('click', () => {
  netPreview = !netPreview;
  $('net-preview').setAttribute('aria-pressed', String(netPreview));
  draw();
});

function startingCanvasName() {
  const index = frames.findIndex(frame => frame.some(Boolean));
  if (index === -1) return 'blank-canvas';

  const words = frameNames[index].normalize('NFKC').toLowerCase().match(/\p{L}[\p{L}\p{M}\p{N}]*|\p{N}+/gu);
  if (words) return [...words.join('-')].slice(0, 44).join('').replace(/-$/, '');

  let hash = 2166136261;
  for (const pixel of frames[index]) hash = Math.imul(hash ^ pixel, 16777619);
  return 'custom-canvas-' + (hash >>> 0).toString(16).padStart(8, '0');
}

function gifFilename(corrected) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
  const profile = corrected ? '-evergreen' : '';
  return startingCanvasName() + '-' + WIDTH + 'x' + HEIGHT + profile + '-' + timestamp + '-' + suffix + '.gif';
}

$('export').addEventListener('click', () => {
  const corrected = exportProfile === EVERGREEN_PROFILE;
  const filename = gifFilename(corrected);
  const outputFrames = corrected ? frames.map(frame => frame.map(exportColor)) : frames;
  const bytes = encodeGif(outputFrames, WIDTH, HEIGHT, fps);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  const profileName = corrected ? ' with H6811 Evergreen' : '';
  announce('Exported a 40 × 12 GIF' + profileName + ' (' + (bytes.length / 1024).toFixed(1) + ' KB).');
});

refresh();
