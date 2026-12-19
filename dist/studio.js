'use strict';

const LIMIT = 120;
const modelPicker = document.getElementById('net-model');
for (const [label, curtain] of [['Govee', false], ['Govee · Experimental profiles', true]]) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const [id, profile] of lightModels) {
    if (Boolean(profile.curtain) !== curtain) continue;
    group.append(new Option(lightModelOption(id), id));
  }
  modelPicker.append(group);
}
const preferenceKey = 'netlight-studio-preferred-model';
const sessionProjects = new Map();
const recentProjectsKey = 'netlight-studio-recent-projects-v1';
let catalog = { active: {}, projects: [] };
let revision;
let durableRevision;
let pendingSave = Promise.resolve();
let inFlight;
const pendingRevisions = new Set();
const recoveryKey = 'netlight-studio-pending-v2';
let unsaved = false;
let storageAvailable = false;
let switching = false;
const creationModes = ['prompt', 'draw', 'preset', 'scroll'];
const recentProjects = document.getElementById('recent-projects');
const recentDialog = document.getElementById('recent-projects-dialog');
let projectId;
let exportedFilename;
let modelId = 'H6811';
try {
  // Keep independent tabs on their own model, even across immediate reloads.
  const savedModel = sessionStorage.getItem(preferenceKey) || localStorage.getItem(preferenceKey);
  if (lightModels.has(savedModel)) modelId = savedModel;
} catch (_) {
  // The default model also works when browser storage is blocked.
}
let model = lightModels.get(modelId);
let WIDTH = model.width;
let HEIGHT = model.height;
const gridLabel = () => WIDTH + ' × ' + HEIGHT;
const $ = id => document.getElementById(id);
const canvas = $('canvas');
const context = canvas.getContext('2d');
const colors = [
  ['Lime', 0xb5f585], ['Green', 0x30c984], ['Teal', 0x238a76],
  ['Blue', 0x409efa], ['Lavender', 0xb19aff], ['Pink', 0xef72a1],
  ['Red', 0xff5659], ['Orange', 0xffa044], ['White', 0xfff1d2]
];
const cssColor = color => '#' + color.toString(16).padStart(6, '0');
const empty = () => new Array(WIDTH * HEIGHT).fill(0);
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
      if (theme === 'snow' && (y === HEIGHT - 1 || speckle > .955)) put(x, y, y === HEIGHT - 1 ? 0x4389b2 : 0xd0ebff);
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

const starterScene = chooseStarterPreset(new Date().getMonth() + 1);

function validTimeline(project, { width, height }) {
  return project && Array.isArray(project.frames) && project.frames.length > 0 &&
    project.frames.length <= LIMIT && project.frames.every(frame =>
      Array.isArray(frame) && frame.length === width * height &&
      frame.every(pixel => Number.isInteger(pixel) && pixel >= 0 && pixel <= 0xffffff));
}

async function refreshCatalog() {
  const saved = await projectStore.list();
  catalog = saved;
  renderRecentProjects(saved);
  return saved;
}

function storageWarning(message) {
  $('storage-warning').textContent = message;
  $('storage-warning').hidden = !message;
}

function encodeTimeline(animation) {
  // A 24-bit RGB pixel takes exactly four base64 characters.
  return animation.map(frame => btoa(frame.map(pixel =>
    String.fromCharCode(pixel >>> 16, (pixel >>> 8) & 255, pixel & 255)).join('')));
}

function decodeProject(entry) {
  const { project } = entry;
  const { width, height } = lightModels.get(entry.model);
  const cells = width * height;
  if (!Array.isArray(project.frames) || !project.frames.length || project.frames.length > LIMIT) return;
  try {
    const animation = project.frames.map(encoded => {
      if (typeof encoded !== 'string' || encoded.length !== cells * 4) throw new Error('Invalid frame size');
      const rgb = atob(encoded);
      if (rgb.length !== cells * 3) throw new Error('Invalid frame pixels');
      return Array.from({ length: cells }, (_, i) =>
        (rgb.charCodeAt(i * 3) << 16) | (rgb.charCodeAt(i * 3 + 1) << 8) | rgb.charCodeAt(i * 3 + 2));
    });
    return { ...project, id: entry.id, frames: animation };
  } catch (_) {
    // An unreadable entry should not affect the rest of the project list.
  }
}

function starterProject() {
  const scene = model.curtain ? curtainPresetCatalog['Curtain Lights'][0] : starterScene;
  const frames = presetFramesForModel(scene);
  return { frames, frameNames: frames.map(() => scene[0]), selected: 0, fps: presetFps, starter: true };
}

function createProjectId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
}

async function migrateLegacyProjects() {
  const failures = [];
  async function migrate(key, entry, decode, active) {
    try {
      if (await projectStore.migrated(key)) return;
      const project = decode();
      if (!project || !validTimeline(project, lightModels.get(entry.model))) throw Error();
      await projectStore.write(entry, project, key, active);
    } catch {
      failures.push(entry.filename || key);
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(recentProjectsKey) || '{"projects":[]}');
    if (!Array.isArray(saved.projects)) throw Error();
    for (const [index, entry] of saved.projects.entries()) {
      if (!entry || !lightModels.has(entry.model) || typeof entry.id !== 'string' || !entry.id ||
          typeof entry.filename !== 'string' || !Number.isFinite(entry.edited)) {
        failures.push('entry ' + (index + 1));
        continue;
      }
      await migrate('recent:' + entry.id, entry, () => decodeProject(entry), saved.active?.[entry.model] === entry.id);
    }
  } catch {
    failures.push('recent projects');
  }
  for (const [id, profile] of lightModels) {
    if (!profile.storage) continue;
    try {
      const source = localStorage.getItem(profile.storage);
      if (!source) continue;
      const old = JSON.parse(source);
      if (!validTimeline(old, profile)) throw Error();
      const entry = { id: 'legacy-' + id, model: id, edited: Date.now(),
        filename: projectName(old.frames, old.frameNames) + '-' + profile.width + 'x' + profile.height + '.gif' };
      await migrate('legacy:' + id, entry, () => old, true);
    } catch {
      failures.push(id);
    }
  }
  if (failures.length) storageWarning('Could not migrate ' + failures.join(', ') + '. Original browser data retained.');
}

async function activeProject(id) {
  if (!storageAvailable) return sessionProjects.get(id);
  const saved = await refreshCatalog();
  const key = saved.active[id];
  if (key && saved.projects.some(entry => entry.id === key && entry.model === id)) {
    return projectStore.read(key);
  }
}

let sampleVisible = false;
let frames;
let frameNames;
let selected;
let fps;
const draftFields = [
  'art-prompt', 'theme', 'effect', 'preset-category', 'preset-placement',
  'scroll-message', 'scroll-color', 'scroll-speed', 'scroll-intensity', 'scroll-category', 'scroll-effect'
];

function loadProject(project = starterProject()) {
  revision = durableRevision = project.revision;
  unsaved = false;
  sampleVisible = project.starter === true || project.sample === true;
  projectId = project.id;
  exportedFilename = project.exportedFilename;
  frames = project.frames;
  frameNames = frames.map((_, index) => typeof project.frameNames?.[index] === 'string' ? project.frameNames[index] : '');
  selected = Number.isInteger(project.selected) && frames[project.selected] ? project.selected : 0;
  fps = [2, 4, 6, 8, 10, 12, 15, 20].includes(project.fps) ? project.fps : 6;
  return project;
}

let netPreview = true;
let creationMode = 'prompt';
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

function projectStatus(message = '') {
  const status = $('project-status');
  status.textContent = message;
  status.hidden = !message;
  $('recent-save-status').textContent = message || (unsaved ? 'Saving…' : projectId ? 'Saved in this browser.' : 'No saved project is open.');
}

function projectOption(entry) {
  return new Option(entry.filename + ' · ' + new Date(entry.edited).toLocaleString() + ' · ' + entry.model, entry.id);
}

function displayUsage(saved) {
  const bytes = saved.projects.reduce((sum, entry) => sum + entry.bytes, 0);
  const usage = storageAvailable ?
    saved.projects.length + (saved.projects.length === 1 ? ' project' : ' projects') + ' · ~' +
    (bytes < 1e6 ? Math.ceil(bytes / 1000) + ' KB' : (bytes / 1e6).toFixed(2) + ' MB') +
    (bytes >= 50e6 ? ' · Consider downloading backups' : '') : 'Session only';
  $('project-usage').textContent = usage;
  $('recent-project-usage').textContent = usage;
}

function renderRecentProjects(saved = catalog) {
  displayUsage(saved);
  if (!recentDialog.open) return;
  const filter = $('project-model-filter').value;
  const query = $('project-search').value.trim().toLocaleLowerCase();
  const list = $('project-list');
  const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.projectId : null;
  const matches = saved.projects.filter(entry =>
    (!filter || entry.model === filter) && entry.filename.toLocaleLowerCase().includes(query)).sort((a, b) => b.edited - a.edited);
  const rows = matches.map(entry => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.dataset.projectId = entry.id;
    if (entry.id === projectId) button.setAttribute('aria-current', 'true');
    const title = document.createElement('strong');
    title.textContent = entry.filename;
    const metadata = document.createElement('span');
    metadata.textContent = entry.model + ' · ' + new Date(entry.edited).toLocaleString() +
      (entry.id === projectId ? ' · Current project' : '');
    button.append(title, metadata);
    row.append(button);
    return row;
  });
  list.replaceChildren(...rows);
  if (focusedId) {
    const replacement = rows.find(row => row.firstChild.dataset.projectId === focusedId);
    (replacement?.firstChild || $('project-search')).focus({ preventScroll: true });
  }
  $('project-list-empty').textContent = matches.length ? '' :
    saved.projects.length ? 'No projects match your search and model.' : 'No saved projects in this browser yet.';
  recentDialog.querySelector('[data-project-action="delete"]').hidden = !saved.projects.length;
  recentDialog.querySelector('[data-project-action="persist"]').hidden = !storageAvailable || !navigator.storage?.persist;
}

function currentProjectSnapshot() {
  const name = creationMode === 'scroll' ? scrollBaseName() :
    creationMode === 'preset' && selectedPreset ? presetBaseName() : startingCanvasName();
  const displayName = exportedFilename || name + '-' + WIDTH + 'x' + HEIGHT + '.gif';
  const draft = Object.fromEntries(draftFields.map(id => [id, $(id).value]));
  return {
    filename: displayName,
    project: {
      frames, frameNames, selected, fps, draft, sample: sampleVisible, story: storyEditor.read(),
      mode: creationMode, response: artData.value, presetTitle: selectedPreset?.title, exportedFilename
    }
  };
}

// A reload can abort IDB requests before their success handlers run. Only
// checkpoint a pending write on navigation, never a whole project collection.
window.addEventListener('pagehide', () => {
  if (!inFlight) return;
  try {
    const { entry, project, next } = inFlight;
    sessionStorage.setItem(recoveryKey, JSON.stringify({
      entry, next, previous: [durableRevision, ...pendingRevisions],
      project: { ...project, frames: encodeTimeline(project.frames) }
    }));
  } catch {
    // Restricted tabs may disallow sessionStorage as well as IndexedDB.
  }
});

async function recoverPending() {
  try {
    const text = sessionStorage.getItem(recoveryKey);
    if (!text) return;
    const { entry, project, next, previous } = JSON.parse(text);
    const saved = await projectStore.list();
    const current = saved.projects.find(item => item.id === entry.id);
    if (current?.revision !== next) {
      const copy = decodeProject({ ...entry, project });
      if (!copy || !previous.includes(current?.revision ?? null) ||
          (!current && await projectStore.migrated('deleted:' + entry.id))) {
        storageWarning('Another tab changed or deleted the project. The older edit was not applied.');
      } else {
        copy.revision = current?.revision;
        await projectStore.write(entry, copy, undefined, true, next);
      }
    }
    sessionStorage.removeItem(recoveryKey);
  } catch {
    storageWarning('Could not restore the pending edit. Check available browser storage.');
  }
}

function save(message, filename) {
  projectId ||= createProjectId();
  if (filename) exportedFilename = filename;
  const snapshot = currentProjectSnapshot();
  const project = { ...snapshot.project, id: projectId };
  sessionProjects.set(modelId, project);
  const entry = { id: projectId, model: modelId, filename: snapshot.filename, edited: Date.now() };
  const previous = revision;
  const next = revision = createProjectId();
  pendingRevisions.add(next);
  inFlight = { entry, project, next };
  unsaved = true;
  announce(message || 'Saving…');
  $('recent-save-status').textContent = 'Saving…';
  // Start the IDB transaction in this event turn, even on an immediate reload.
  pendingSave = projectStore.write(entry, { ...project, revision: previous }, undefined, true, next)
    .then(async () => {
      pendingRevisions.delete(next);
      durableRevision = next;
      if (revision !== next) return;
      inFlight = null;
      unsaved = false;
      projectStatus();
      if (!message) announce('Edits are saved in this browser.');
      await refreshCatalog().catch(() => storageWarning('Reload to refresh saved projects.'));
    }).catch(error => {
      pendingRevisions.delete(next);
      if (revision !== next) return;
      inFlight = null;
      revision = durableRevision;
      unsaved = true;
      const reason = error.message.includes('another tab') ? error.message : 'Browser storage is unavailable or full.';
      projectStatus(reason + ' Unsaved edits. Download project JSON to keep a copy.');
      announce('Unsaved edits.');
    });
}

async function switchProject(work) {
  if (switching) return;
  switching = true;
  document.body.inert = true;
  try {
    await pendingSave;
    if (unsaved && !confirm('Unsaved edits may be lost. Continue without saving?')) return;
    await work();
  } catch {
    projectStatus('The project could not be opened. Your saved projects are unchanged.');
  } finally {
    if (modelPicker.value !== modelId) rememberPreferredModel();
    modelPicker.value = modelId;
    document.body.inert = false;
    switching = false;
  }
}

function remember() {
  history.push({ frames: frames.map(frame => frame.slice()), frameNames: frameNames.slice(), selected, fps, sampleVisible });
  sampleVisible = false;
  $('sample-label').hidden = true;
  if (history.length > 30) history.shift();
}

function calibrateVideoColor(color) {
  const source = [color >> 16, (color >> 8) & 255, color & 255].map(channel => channel / 255);
  const peak = Math.max(...source);
  const spread = peak - Math.min(...source);
  if (peak <= 0.08 || spread === 0) return color;

  // Inverse of the camera-relative chromaticity fit from the H6811 swatch video.
  const [r, g, b] = source.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const corrected = [
    Math.max(0, 1.030442 * r - 0.045339 * g - 0.038096 * b) ** (1 / 1.015468),
    Math.max(0, -0.038477 * r + 1.321236 * g - 0.246062 * b) ** (1 / 0.788076),
    Math.max(0, 0.004914 * r - 0.168745 * g + 1.310341 * b) ** (1 / 0.856765)
  ];
  const scale = peak / Math.max(...corrected);
  // Preserve neutral tones and taper the correction where dark patches were hard to measure.
  const strength = 0.8 * Math.min(4 * spread / peak, 1) * Math.min((peak - 0.08) / 0.18, 1);
  const [red, green, blue] = corrected.map((channel, index) =>
    Math.round(255 * (source[index] + (channel * scale - source[index]) * strength)));
  return (red << 16) | (green << 8) | blue;
}

function ledPreviewColor(color) {
  if (!model.calibrated) return [color >> 16, (color >> 8) & 255, color & 255];
  const calibrated = calibrateVideoColor(color);
  // Forward fit of the camera-relative color measured in the H6811 recording.
  const red = ((calibrated >> 16) / 255) ** 1.015468;
  const green = (((calibrated >> 8) & 255) / 255) ** 0.788076;
  const blue = ((calibrated & 255) / 255) ** 0.856765;
  const measured = [
    0.971702 * red + 0.037861 * green + 0.035360 * blue,
    0.028298 * red + 0.776568 * green + 0.146650 * blue,
    0.099864 * green + 0.781913 * blue
  ];
  const peak = Math.max(calibrated >> 16, (calibrated >> 8) & 255, calibrated & 255);
  const measuredPeak = Math.max(...measured);
  return measured.map(channel => Math.round(peak * (channel / measuredPeak) ** (1 / 2.2)));
}

function paintNet(target, frame, scale) {
  const context = target.getContext('2d');
  context.fillStyle = '#080910';
  context.fillRect(0, 0, target.width, target.height);
  paintLedDots(context, frame, scale);
}

function paintLedDots(context, frame, scale, left = 0, top = 0, showOff = true, brighter = false) {
  const colors = new Map();
  frame.forEach((color, index) => {
    const x = left + (index % WIDTH + 0.5) * scale;
    const y = top + (Math.floor(index / WIDTH) + 0.5) * scale;
    if (!color) {
      if (!showOff) return;
      context.fillStyle = '#20212a';
      context.beginPath();
      context.arc(x, y, scale * 0.045, 0, Math.PI * 2);
      context.fill();
      return;
    }

    if (!colors.has(color)) {
      const rgb = ledPreviewColor(color);
      const gain = brighter ? Math.max(1, Math.min(1.35, 255 / Math.max(...rgb))) : 1;
      colors.set(color, rgb.map(channel => Math.round(channel * gain)));
    }
    const rgb = colors.get(color);
    const core = rgb.map(channel => Math.round(channel * 0.82 + Math.max(...rgb) * 0.18));
    const radius = scale * (brighter ? 0.50 : 0.48);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgb(${core.join(',')})`);
    glow.addColorStop(0.19, `rgba(${rgb.join(',')},0.96)`);
    glow.addColorStop(0.32, `rgba(${rgb.join(',')},${brighter ? 0.64 : 0.35})`);
    glow.addColorStop(0.64, `rgba(${rgb.join(',')},${brighter ? 0.18 : 0.09})`);
    glow.addColorStop(1, `rgba(${rgb.join(',')},0)`);
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  });
}

function paintPlaybackPreview(target, frame) {
  if (target.classList.contains('street-view')) paintStreetPreview(target, frame);
  else paintNet(target, frame, target.width / WIDTH);
}

function paintCanvas(target, frame, scale, showGrid) {
  const ctx = target === canvas ? context : target.getContext('2d');
  ctx.fillStyle = '#090a0e';
  ctx.fillRect(0, 0, target.width, target.height);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const color = frame[offset(x, y)];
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
  const frame = frames[playback ? playbackFrame : selected];
  const street = canvas.classList.contains('street-view');
  if (netPreview || street) paintPlaybackPreview(canvas, frame);
  else paintCanvas(canvas, frame, 20, grid && !playback && creationMode === 'draw');
  if (!street && keyboard && !playback && document.activeElement === canvas) {
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.strokeRect(keyboard.x * 20 + 1, keyboard.y * 20 + 1, 18, 18);
  }
}

function describeDownload(source, name, count, rate) {
  const area = $(source + '-delivery');
  area.querySelector('.delivery-result').hidden = true;
  const seconds = Number((count / rate).toFixed(2));
  $(source + '-info').textContent = name + ' · ' + modelId + ' · ' + gridLabel() + ' · ' + seconds + ' s';
}

function describeTimeline() {
  describeDownload('timeline', sampleVisible ? 'Sample animation' : 'Timeline', frames.length, fps);
  if (checkedArt) describeArtReview();
  describeAiPreview();
}

function presetCapacity() {
  if (!selectedPreset) return;
  const replace = $('preset-placement').value === 'replace';
  const count = (replace || hasBlankPlaceholder() ? 0 : frames.length) + selectedPreset.frames.length;
  $('preset-load').disabled = count > LIMIT;
  $('capacity').textContent = count + ' / ' + LIMIT + ' frames after ' + (replace ? 'replacement' : 'adding') +
    (count > LIMIT ? '. Choose Replace timeline or download the preset directly.' : '. You can undo this edit.');
}

function requestGif(source, action) {
  const result = $(source + '-delivery').querySelector('.delivery-result');
  const status = result.querySelector('span');
  result.hidden = false;
  try {
    action();
    status.textContent = 'Download requested. Import the GIF in Govee Home → ' + model.name + ' → DIY.' +
      (model.curtain ? ' Experimental profile. Playback is unverified.' : '');
    return true;
  } catch {
    status.textContent = 'Could not create the GIF. Try the download again.';
    return false;
  }
}

for (const button of document.querySelectorAll('[data-dismiss]')) {
  button.onclick = () => {
    button.parentElement.hidden = true;
    button.closest('.delivery').querySelector('.primary').focus();
  };
}

function refresh(reveal = false) {
  describeTimeline();
  draw();
  $('speed').value = fps;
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
  if (creationMode !== 'draw' || canvas.classList.contains('street-view')) return;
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
  if (!pointer || event.pointerId !== pointer.id || tool === 'fill' || canvas.classList.contains('street-view')) return;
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
  if (creationMode !== 'draw' || canvas.classList.contains('street-view')) return;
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
  if (last === importedEdit) {
    importedEdit = null;
    $('apply-feedback').textContent = '';
    aiTutorial.advance('paste');
  }
  frames = last.frames;
  frameNames = last.frameNames;
  selected = last.selected;
  fps = last.fps;
  sampleVisible = last.sampleVisible;
  $('sample-label').hidden = !sampleVisible;
  refresh(true);
  save('Undid the last edit.');
}
$('undo').addEventListener('click', undo);
document.addEventListener('keydown', event => {
  if (creationMode === 'preset' || creationMode === 'scroll') return;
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

function hasBlankPlaceholder() {
  return frames.length === 1 && !frameNames[0] && !frames[0].some(Boolean);
}

const pickPromptIdea = createPromptIdeaPicker();
const pickInspirationSeed = createPromptIdeaPicker();
const artPrompt = $('art-prompt');
const usePromptIdea = $('use-prompt-idea');
const generatePromptIdea = $('generate-prompt-idea');
let promptIdea;
let inspirationRequest;

function showPromptIdea(idea, source = 'Example') {
  promptIdea = idea;
  $('prompt-idea-category').textContent = source + ' · ' + idea.category;
  $('prompt-idea-text').textContent = idea.prompt;
}

function syncPromptIdeaAction() {
  usePromptIdea.textContent = artPrompt.value.trim() ? 'Replace with example' : 'Use example';
}

showPromptIdea(pickPromptIdea());
artPrompt.addEventListener('input', syncPromptIdeaAction);
$('next-prompt-idea').addEventListener('click', () => {
  inspirationRequest?.abort();
  promptFeedback('prompt-idea-feedback', '');
  showPromptIdea(pickPromptIdea());
});
usePromptIdea.addEventListener('click', () => {
  artPrompt.value = promptIdea.prompt;
  storyEditor.update();
  syncPromptIdeaAction();
  artPrompt.focus();
});

function inspirationSettings() {
  const plan = storyEditor.update();
  if (plan.error) return null;
  const { parts, style, camera, entry } = storyEditor.read();
  return { parts: Number(parts), style, camera, entry, colors: plan.cap, fps: plan.rate, frames: plan.total,
    scenes: plan.segments.filter(item => item.slot % 2 === 0).map(item => item.count),
    transitions: plan.segments.filter(item => item.slot === 1 || item.slot === 3).map(item => item.label),
    loop: plan.segments.at(-1).label };
}

function storyFallback(seed, parts) {
  if (parts === 1) return seed;
  const stories = [
    ['A fox spots a glowing snowball.', 'It taps the ball with its nose.', 'The ball bursts into stars and the fox grins.'],
    ['A tiny rocket lands by a flower.', 'The flower grows taller than the rocket.', 'The rocket takes off with a petal as a hat.'],
    ['A penguin finds a bright red scarf.', 'A gust lifts the scarf into the air.', 'It lands around the penguin’s neck.']
  ];
  const choices = stories.map(beats => beats.filter((_, i) => parts === 3 || i !== 1)
    .map((beat, i) => (i + 1) + '. ' + beat).join(' ')).filter(text => text !== promptIdea.prompt);
  return { category: parts + '-part story', prompt: choices[Math.floor(Math.random() * choices.length)] };
}

generatePromptIdea.addEventListener('click', async () => {
  const story = inspirationSettings();
  if (!story) {
    promptFeedback('prompt-idea-feedback', 'Check the story settings before generating an idea.', true);
    storyEditor.update(true);
    return;
  }
  const changed = () => {
    if (JSON.stringify(story) === JSON.stringify(inspirationSettings())) return false;
    promptFeedback('prompt-idea-feedback', 'Story settings changed. Generate another idea to match.');
    return true;
  };
  const candidate = pickInspirationSeed();
  const seed = candidate.prompt === promptIdea.prompt ? pickInspirationSeed() : candidate;
  const request = new AbortController();
  inspirationRequest = request;
  generatePromptIdea.disabled = true;
  promptFeedback('prompt-idea-feedback', 'Generating a new idea…');
  const timeout = setTimeout(() => request.abort('timeout'), 20000);
  try {
    const response = await fetch('/api/prompt-inspiration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seed: seed.prompt, model: modelId, story, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }),
      signal: request.signal
    });
    if (!response.ok) throw new Error('Inspiration unavailable');
    const { prompt } = await response.json();
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > artPrompt.maxLength) throw new Error('Invalid prompt');
    if (request.signal.aborted || changed()) return;
    showPromptIdea({ category: seed.category, prompt }, 'Generated idea');
    promptFeedback('prompt-idea-feedback', '');
  } catch (_) {
    if (request.signal.aborted && request.signal.reason !== 'timeout') return;
    if (changed()) return;
    showPromptIdea(storyFallback(seed, story.parts));
    promptFeedback('prompt-idea-feedback', 'AI inspiration is unavailable right now. Here’s a built-in idea instead.');
  } finally {
    clearTimeout(timeout);
    inspirationRequest = undefined;
    generatePromptIdea.disabled = false;
  }
});

function syncEditorCanvasLabel() {
  const street = canvas.classList.contains('street-view');
  const editable = creationMode === 'draw' && !street;
  canvas.tabIndex = editable ? 0 : -1;
  const view = netPreview ? 'Net View' : 'GIF View';
  canvas.setAttribute('aria-label', street ? 'House preview of the animation on a garage-mounted net.'
    : editable ? WIDTH + ' by ' + HEIGHT + ' pixel editor. ' + view + '. Use arrow keys to move and Space to apply the selected tool.'
      : WIDTH + ' by ' + HEIGHT + ' animation preview. ' + view + '.');
}

const hintKey = 'netlight-studio-hide-mode-tips';
function showModeHints(visible) {
  $('mode-hints').textContent = visible ? 'Hide tips' : 'Show tips';
  $('mode-hints').setAttribute('aria-expanded', String(visible));
  $('creation-choices').classList.toggle('compact-modes', !visible);
}
try { showModeHints(localStorage.getItem(hintKey) !== 'yes'); } catch { showModeHints(true); }
$('mode-hints').addEventListener('click', () => {
  const visible = $('mode-hints').getAttribute('aria-expanded') !== 'true';
  showModeHints(visible);
  try { localStorage.setItem(hintKey, visible ? 'no' : 'yes'); } catch { /* This visit only. */ }
});

function jumpTo(target) {
  target.focus({ preventScroll: true });
  const top = target.getBoundingClientRect().top - document.querySelector('.header').getBoundingClientRect().bottom - 12;
  window.scrollBy(0, top);
}
$('jump-preview').onclick = () => jumpTo($($('jump-preview').getAttribute('aria-controls')));
for (const button of document.querySelectorAll('[data-back-to-modes]')) {
  button.onclick = () => jumpTo($(creationMode + '-mode'));
}

function setCreationMode(mode) {
  $('sample-label').hidden = !sampleVisible;
  $('jump-preview').setAttribute('aria-controls', mode === 'preset' ? 'preset-title' :
    mode === 'scroll' ? 'greeting-preview' : 'canvas-title');
  creationMode = mode;
  const drawing = mode === 'draw';
  const browsing = mode === 'preset';
  const scrolling = mode === 'scroll';
  const workspace = document.querySelector('.workspace');
  workspace.dataset.mode = mode;
  workspace.hidden = browsing || scrolling;
  describeTimeline();
  $('export-options').open = false;
  $('preset-library').hidden = !browsing;
  $('scroll-text').hidden = !scrolling;
  const sidebar = workspace.querySelector('.sidebar');
  const editor = workspace.querySelector('.editor');
  if (mode === 'prompt' && editor.nextElementSibling === sidebar) editor.before(sidebar);
  else if (mode !== 'prompt' && sidebar.nextElementSibling === editor) sidebar.before(editor);
  $('prompt-workflow').hidden = mode !== 'prompt';
  aiTutorial.setActive(mode === 'prompt');
  document.querySelectorAll('[data-drawing]').forEach(control => { control.hidden = !drawing; });
  $('prompt-mode').setAttribute('aria-pressed', String(mode === 'prompt'));
  $('draw-mode').setAttribute('aria-pressed', String(drawing));
  $('preset-mode').setAttribute('aria-pressed', String(browsing));
  $('scroll-mode').setAttribute('aria-pressed', String(scrolling));
  syncEditorCanvasLabel();
  if (!scrolling) stopScrollPreview();
  if (!browsing) stopPresetPreview();
  if (scrolling) {
    stop();
    refreshScrollPreview();
  } else if (browsing) {
    stop();
    if (!selectedPreset) renderPresetCategory();
    else {
      describeDownload('preset', selectedPreset.title, selectedPreset.frames.length, presetFps);
      presetCapacity();
    }
  } else {
    draw();
  }
}

function changeCreationMode(mode) {
  if (creationMode === mode) return;
  setCreationMode(mode);
  save();
}

const homeLink = document.querySelector('.brand');
if (location.protocol === 'file:') homeLink.href = './index.html';
homeLink.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  changeCreationMode('prompt');
  if (location.href === homeLink.href) {
    event.preventDefault();
    window.scrollTo(0, 0);
  }
});

$('prompt-mode').addEventListener('click', () => changeCreationMode('prompt'));
$('draw-mode').addEventListener('click', () => changeCreationMode('draw'));
$('preset-mode').addEventListener('click', () => changeCreationMode('preset'));
$('scroll-mode').addEventListener('click', () => changeCreationMode('scroll'));
$('edit-imported').addEventListener('click', () => {
  changeCreationMode('draw');
  canvas.focus();
});

const presetCategory = $('preset-category');
const netGallery = storyGallery(presetCatalog);
const curtainGallery = storyGallery(curtainPresetCatalog);
const currentPresetCatalog = () => model.curtain ? curtainGallery : netGallery;

let selectedPreset;
let presetPreviewFrame = 0;
let presetPreviewTimer = 0;

function stopPresetPreview() {
  clearInterval(presetPreviewTimer);
  presetPreviewTimer = 0;
  $('preset-play').textContent = 'Play preview';
  $('preset-play').setAttribute('aria-pressed', 'false');
}

function paintPresetPreview() {
  if (selectedPreset) paintPlaybackPreview($('preset-preview'), selectedPreset.frames[presetPreviewFrame]);
}

function showPreset(preset, button) {
  const wasPlaying = Boolean(presetPreviewTimer);
  stopPresetPreview();
  selectedPreset = preset;
  presetPreviewFrame = 0;
  describeDownload('preset', preset.title, preset.frames.length, presetFps);
  presetCapacity();
  $('preset-title').textContent = preset.title;
  $('preset-description').textContent = preset.description;
  for (const item of $('preset-gallery').children) item.setAttribute('aria-pressed', String(item === button));
  promptFeedback('preset-feedback', '');
  paintPresetPreview();
  if (wasPlaying) playPresetPreview();
}

function presetFramesForModel(scene) {
  if (scene[2] === 'story') return buildStoryReel(scene[3], WIDTH, HEIGHT);
  if (model.curtain) return buildCurtainPreset(scene[2], WIDTH, HEIGHT);
  if (Object.hasOwn(extendedPresets, scene[2])) return buildPresetFrames(scene, WIDTH);
  return buildPresetFrames(scene).map(frame => WIDTH === 40 ? frame :
    Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
      frame[Math.floor(i / WIDTH) * 40 + Math.floor((i % WIDTH + 0.5) * 40 / WIDTH)]));
}

function renderPresetCategory(savedTitle) {
  const gallery = $('preset-gallery');
  gallery.replaceChildren();
  for (const scene of currentPresetCatalog()[presetCategory.value]) {
    const [title, description] = scene;
    const preset = { title, description, frames: presetFramesForModel(scene) };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-card';
    button.setAttribute('aria-pressed', 'false');
    const thumbnail = document.createElement('canvas');
    thumbnail.width = WIDTH;
    thumbnail.height = HEIGHT;
    thumbnail.setAttribute('aria-hidden', 'true');
    paintCanvas(thumbnail, preset.frames[Math.floor(preset.frames.length / 3)], 1, false);
    const name = document.createElement('span');
    name.textContent = scene[2] === 'story' ? title + ' · ' + scene[3].cast.length + '-part' : title;
    button.append(thumbnail, name);
    button.addEventListener('click', () => {
      showPreset(preset, button);
      save();
    });
    gallery.append(button);
    if (gallery.children.length === 1 || preset.title === savedTitle) showPreset(preset, button);
  }
}

function playPresetPreview() {
  $('preset-play').textContent = 'Pause preview';
  $('preset-play').setAttribute('aria-pressed', 'true');
  presetPreviewTimer = setInterval(() => {
    presetPreviewFrame = (presetPreviewFrame + 1) % selectedPreset.frames.length;
    paintPresetPreview();
  }, 1000 / presetFps);
}

presetCategory.addEventListener('change', () => renderPresetCategory());
$('preset-play').addEventListener('click', () => {
  if (presetPreviewTimer) stopPresetPreview();
  else playPresetPreview();
});
$('preset-placement').addEventListener('change', event => {
  presetCapacity();
  $('preset-load').textContent = event.target.value === 'replace' ? 'Replace with preset' : 'Add preset';
});
$('preset-load').addEventListener('click', () => {
  const replace = $('preset-placement').value === 'replace';
  const start = replace || hasBlankPlaceholder() ? 0 : frames.length;
  if (start + selectedPreset.frames.length > LIMIT) {
    promptFeedback('preset-feedback', 'The timeline holds up to ' + LIMIT + ' frames. Remove some frames or choose Replace animation.', true);
    return;
  }
  const { title, frames: presetFrames } = selectedPreset;
  setCreationMode('draw');
  const message = replace ? 'Replaced the timeline with ' + title + '.' : 'Added ' + title + ' to the timeline.';
  change(message, () => {
    frames.splice(start, frames.length - start, ...presetFrames.map(frame => frame.slice()));
    frameNames.splice(start, frameNames.length - start, ...presetFrames.map(() => title));
    selected = start;
  }, true);
  $('play').focus();
});
function presetBaseName() {
  return selectedPreset.title.toLowerCase().match(/[a-z0-9]+/g).join('-');
}

$('preset-download').addEventListener('click', () => {
  requestGif('preset', () => downloadAnimation(selectedPreset.frames, presetFps, gifFilename(presetBaseName())));
});

let requestedStory = null;
let promptCopyRequest = 0;
async function copyChatPrompt(frameCount, copyButton, plan) {
  const description = $('art-prompt').value.trim();
  if (!description) {
    promptFeedback('copy-feedback', 'Enter an idea before copying your prompt.', true);
    $('art-prompt').focus();
    return;
  }

  const request = ++promptCopyRequest;
  const built = $('built-prompt');
  requestedStory = plan || { total: frameCount };
  if (checkedArt) describeArtReview();
  built.value = chatArtPrompt(description, frameCount, fps, '', plan);
  aiTutorial.advance('chat');

  try {
    await navigator.clipboard.writeText(built.value);
    if (request !== promptCopyRequest) return;
    built.hidden = true;
    promptFeedback('copy-feedback', 'Prompt copied. Paste it into your AI chat.');
  } catch (_) {
    if (request !== promptCopyRequest) return;
    built.hidden = false;
    if (document.activeElement === copyButton) {
      built.focus();
      built.select();
    }
    promptFeedback('copy-feedback', 'Clipboard access failed. Copy the prompt from the box and paste it into your AI chat.');
  }
}

$('copy-art').addEventListener('click', event => copyChatPrompt(1, event.currentTarget));
$('copy-animation').addEventListener('click', event => {
  const plan = storyEditor.update(true);
  if (!plan.error) copyChatPrompt(plan.total, event.currentTarget, plan);
});

let checkedArt = null;
let importedEdit = null;
const artData = $('art-data');
const repairPrompt = $('repair-prompt');
const checkJsonBlock = $('check-json-block');
let artInputGeneration = 0;
let responseTimer;
let responseFrame = 0;
let responseRate = 0;

function stopResponsePreview() {
  clearInterval(responseTimer);
  responseTimer = null;
  $('response-play').setAttribute('aria-pressed', 'false');
  $('response-play').textContent = 'Play response preview';
}

function paintResponsePreview() {
  if (!checkedArt) return;
  const target = $('response-preview');
  target.width = WIDTH * 8;
  target.height = HEIGHT * 8;
  paintCanvas(target, checkedArt.preview[responseFrame], 8, false);
}

$('response-play').addEventListener('click', () => {
  if (responseTimer) return stopResponsePreview();
  if (!checkedArt || checkedArt.count < 2) return;
  const rate = artReviewEffects(checkedArt.count).replaceRate;
  responseRate = rate;
  $('response-play').setAttribute('aria-pressed', 'true');
  $('response-play').textContent = 'Pause response preview';
  responseTimer = setInterval(() => {
    if (!checkedArt || creationMode !== 'prompt' || document.hidden) return stopResponsePreview();
    responseFrame = (responseFrame + 1) % checkedArt.count;
    paintResponsePreview();
  }, 1000 / rate);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopResponsePreview(); });
window.addEventListener('pagehide', stopResponsePreview);

async function readAnimationFile(files) {
  // Cancelled selection does not disturb the existing draft or review.
  if (!files.length) return;
  resetCheckedArt();
  aiTutorial.responseChanged();
  const generation = artInputGeneration, sourceModel = modelId, sourceProject = projectId;
  const feedback = (message, error = false) => {
    promptFeedback('animation-file-status', message, error);
    if (error) $('animation-file').setAttribute('aria-invalid', 'true');
    else $('animation-file').removeAttribute('aria-invalid');
  };
  if (files.length !== 1) return feedback('Choose one animation JSON file at a time.', true);
  const file = files[0];
  if (!file.size) return feedback('This file is empty. Choose a complete animation JSON file.', true);
  if (file.size > LEGACY_ART_LIMITS.bytes) return feedback('Animation JSON exceeds 4 MB. Choose a smaller file. Project backups belong in Recent projects → Import project JSON.', true);
  feedback('Reading ' + file.name + '…');
  try {
    const text = await file.text();
    if (generation !== artInputGeneration || sourceModel !== modelId || sourceProject !== projectId || switching || creationMode !== 'prompt') {
      if (generation === artInputGeneration) feedback('The project changed while reading. Choose the file again.');
      return;
    }
    checkArtResponse(false, text);
    feedback(checkedArt ? 'Checked ' + file.name + '.' : 'Could not use ' + file.name + '. See the validation details below.', !checkedArt);
    if (checkedArt) save();
  } catch {
    if (generation === artInputGeneration) feedback('Could not read this file. Choose it again or paste its JSON.', true);
  }
}

$('animation-file').addEventListener('change', event => {
  const files = Array.from(event.target.files);
  event.target.value = ''; // Selecting the same file again must trigger change.
  readAnimationFile(files);
});
const animationDrop = $('animation-drop');
const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files');
animationDrop.addEventListener('dragover', event => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  animationDrop.dataset.drag = 'true';
});
animationDrop.addEventListener('dragleave', event => {
  if (!(event.relatedTarget instanceof Node) || !animationDrop.contains(event.relatedTarget)) delete animationDrop.dataset.drag;
});
animationDrop.addEventListener('drop', event => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  event.stopPropagation();
  delete animationDrop.dataset.drag;
  readAnimationFile(Array.from(event.dataTransfer.files));
});
// An accidental drop outside the import box must not replace the editor tab.
for (const type of ['dragover', 'drop']) document.addEventListener(type, event => {
  if (hasFiles(event) && !(event.target instanceof HTMLInputElement && event.target.type === 'file')) event.preventDefault();
});

function describeAiPreview() {
  const preview = creationMode === 'prompt' && importedEdit;
  $('canvas-title').textContent = preview ? 'Preview animation' : 'Canvas';
  $('ai-preview-actions').hidden = $('preview-prompt-step').hidden = !preview;
  $('undo-import').hidden = !preview || importedEdit !== history.at(-1);
}

function jumpToResponse() {
  aiTutorial.advance('paste');
  jumpTo(artData);
}

$('jump-to-response').addEventListener('click', jumpToResponse);
$('back-to-response').addEventListener('click', jumpToResponse);
$('preview-import').addEventListener('click', () => jumpTo($('canvas-title')));
$('undo-import').addEventListener('click', () => {
  if (!importedEdit || importedEdit !== history.at(-1)) return;
  undo();
  jumpToResponse();
});

$('copy-repair').addEventListener('click', async () => {
  const instructions = repairPrompt.value;
  try {
    await navigator.clipboard.writeText(instructions);
    if (repairPrompt.value === instructions) promptFeedback('repair-feedback', 'Fix instructions copied.');
  } catch (_) {
    if (repairPrompt.value !== instructions) return;
    repairPrompt.focus();
    repairPrompt.select();
    promptFeedback('repair-feedback', 'Copy the selected instructions and paste them into your AI chat.');
  }
});

function resetCheckedArt() {
  artInputGeneration++;
  stopResponsePreview();
  responseFrame = 0;
  promptFeedback('animation-file-status', '');
  $('animation-file').removeAttribute('aria-invalid');
  checkedArt = null;
  $('apply-prompt-step').hidden = true;
  promptFeedback('import-feedback', '');
  artData.removeAttribute('aria-invalid');
  $('repair-art').hidden = true;
  checkJsonBlock.hidden = true;
  repairPrompt.value = '';
  promptFeedback('repair-feedback', '');
}

artData.addEventListener('input', () => {
  artInputGeneration++;
  promptFeedback('animation-file-status', '');
  if (checkedArt) {
    resetCheckedArt();
    promptFeedback('import-feedback', 'Response changed. Check it again before importing.');
  } else if (artData.hasAttribute('aria-invalid') || $('animation-file').hasAttribute('aria-invalid')) {
    resetCheckedArt();
  }
  aiTutorial.responseChanged();
  save();
});
$('clear-art').addEventListener('click', () => {
  artData.value = '';
  resetCheckedArt();
  artData.focus();
  aiTutorial.responseChanged();
  save();
});

$('check-art').addEventListener('click', () => checkArtResponse());
checkJsonBlock.addEventListener('click', () => checkArtResponse(true));
$('cancel-art').addEventListener('click', () => {
  resetCheckedArt();
  aiTutorial.advance('paste');
  promptFeedback('import-feedback', 'Review canceled. You can check the response again.');
  jumpTo($('check-art'));
});

function artReviewEffects(count) {
  const placeholder = hasBlankPlaceholder();
  const retained = placeholder ? 0 : frames.length;
  const appendCount = retained + count;
  const replaceRate = requestedStory?.total === count ? requestedStory.rate ?? fps : fps;
  return { placeholder, retained, appendCount, replaceRate };
}

function describeArtRun(count, rate) {
  return count + (count === 1 ? ' frame' : ' frames') + ' · ' + rate + ' FPS · ' +
    Number((count / rate).toFixed(2)) + ' s';
}

function describeArtReview() {
  const { count } = checkedArt;
  const { placeholder, retained, appendCount, replaceRate } = artReviewEffects(count);
  if (responseTimer && responseRate !== replaceRate) stopResponsePreview();
  const summary = count + (count === 1 ? ' valid frame' : ' valid frames') + ' · ' + modelId + ' · ' + gridLabel() + ' pixels';
  $('review-summary').textContent = summary;
  $('review-warning').textContent = requestedStory && requestedStory.total !== count
    ? 'The prompt requested ' + requestedStory.total + (requestedStory.total === 1 ? ' frame' : ' frames') +
      '. This reply has ' + count + '. Both choices keep the timeline at ' + fps + ' FPS.'
    : '';
  const capacity = appendCount > LIMIT;
  $('load-art').disabled = capacity;
  $('append-effect').textContent = capacity
    ? 'Appending would create ' + appendCount + ' frames. The timeline holds up to ' + LIMIT + ' frames.'
    : (placeholder ? 'Uses the blank placeholder.' : 'Keeps ' + retained + (retained === 1 ? ' existing frame.' : ' existing frames.')) +
      ' Result: ' + describeArtRun(appendCount, fps) + '.';
  $('replace-effect').textContent = (placeholder ? 'Uses the blank placeholder.' :
    'Removes ' + retained + (retained === 1 ? ' existing frame.' : ' existing frames.')) +
    ' Result: ' + describeArtRun(count, replaceRate) + '.';
  $('response-timing').textContent = 'Response preview: ' + describeArtRun(count, replaceRate) +
    (replaceRate !== fps ? '. Appending keeps the existing ' + fps + ' FPS.' : '.');
  $('response-play').disabled = count < 2;
}

function artResponsePayload(raw, extractBlock) {
  return extractBlock ? findFencedJson(raw.trim())?.payload || raw : raw;
}

function checkArtResponse(extractBlock = false, fileInput) {
  resetCheckedArt();
  aiTutorial.responseChanged();
  const fromFile = fileInput !== undefined;
  const raw = fromFile ? fileInput : artData.value;
  if (!raw.trim()) {
    if (!fromFile) artData.setAttribute('aria-invalid', 'true');
    promptFeedback('import-feedback', fromFile ? 'This file contains no JSON. Choose a complete animation JSON file.' : 'Paste the JSON reply before checking it.', true);
    return;
  }

  const input = artResponsePayload(raw, extractBlock);
  try {
    const preview = loadPromptArt(input);
    const count = preview.length;
    if (fromFile) artData.value = raw;
    checkedArt = { raw, extractBlock, count, preview };
    const kind = count === 1 ? 'frame' : 'frames';
    promptFeedback('import-feedback', count + ' valid ' + gridLabel() + ' ' + kind + ' ready to review.');
    describeArtReview();
    $('apply-prompt-step').hidden = false;
    paintResponsePreview();
    aiTutorial.advance('apply');
    jumpTo($('review-title'));
  } catch (error) {
    const syntaxError = error instanceof SyntaxError;
    const block = !fromFile && syntaxError && input === artData.value && findFencedJson(input.trim());
    checkJsonBlock.hidden = !block || block.standalone || !block.payload;
    const frameHint = syntaxError ? findMissingFrameBracket(input) : '';
    const message = syntaxError
      ? 'The response is not valid JSON. ' + error.message + ' ' + (frameHint || (checkJsonBlock.hidden
        ? 'Copy just the JSON block, or send the fix instructions below to your AI chat.'
        : 'Check the single JSON block found in your paste, or send the fix instructions below.'))
      : error.message;
    if (!fromFile) artData.setAttribute('aria-invalid', 'true');
    promptFeedback('import-feedback', 'Could not import this response. ' + message, true);
    repairPrompt.value = [
      'Please fix your previous JSON response for Netlight Studio. Keep the same scene and requested frame count.',
      syntaxError
        ? 'Exact JSON parser error (positions refer to the checked payload after trimming whitespace and any outer fence): ' + error.message
        : 'Netlight Studio validation error: ' + error.message,
      frameHint,
      'If the response uses compact version 2, keep version:2 and correct its sprites, track references, and 1-based inclusive key frames. Do not replace tracks with a frames field. Use only the supported declarative operations.',
      'Use the original schema and check that every pixel fits the ' + gridLabel() + ' grid for the Govee ' + modelId + '.',
      'Parse the exact corrected payload and check its structure, frame count, and pixel bounds. Return the complete JSON object in a single fenced JSON code block with no text outside it.'
    ].filter(Boolean).join('\n');
    $('repair-art').hidden = false;
    if (extractBlock) jumpTo($('check-art'));
  }
}

function importCheckedArt(replace) {
  if (!checkedArt) return;
  if (checkedArt.raw !== artData.value) {
    resetCheckedArt();
    aiTutorial.responseChanged();
    promptFeedback('import-feedback', 'Response changed. Check it again before importing.');
    jumpTo($('check-art'));
    return;
  }

  let incoming;
  try {
    incoming = loadPromptArt(artResponsePayload(artData.value, checkedArt.extractBlock));
  } catch {
    checkArtResponse(checkedArt.extractBlock);
    return;
  }
  const count = incoming.length;
  const { retained, appendCount, replaceRate } = artReviewEffects(count);
  if (!replace && appendCount > LIMIT) {
    describeArtReview();
    jumpTo($('review-title'));
    return;
  }

  const start = replace ? 0 : retained;
  const description = $('art-prompt').value.trim() || 'Imported animation';
  const message = 'Imported ' + count + (count === 1 ? ' frame.' : ' frames.');
  resetCheckedArt();
  change(message, () => {
    if (replace) fps = replaceRate;
    requestedStory = null;
    frames.splice(start, frames.length - start, ...incoming);
    frameNames.splice(start, frameNames.length - start, ...incoming.map(() => description));
    selected = start;
    importedEdit = history.at(-1);
  }, true);
  $('apply-feedback').textContent = message;
  aiTutorial.advance('export');
  jumpTo($('canvas-title'));
}

$('load-art').addEventListener('click', () => importCheckedArt(false));
$('replace-art').addEventListener('click', () => importCheckedArt(true));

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
  describeTimeline();
  if (playback) {
    stop();
    play();
  }
  save();
});

function setStreetView(button, enabled) {
  const target = $(button.dataset.streetView);
  target.classList.toggle('street-view', enabled);
  target.height = Math.round(target.width * (enabled ? streetViewHeight / streetViewWidth : HEIGHT / WIDTH));
  button.textContent = enabled ? 'Exit House Preview' : 'Show on House';
  if (target === canvas) syncCanvasPreviewControls();
}

const editorStreetView = document.querySelector('[data-street-view="canvas"]');
const previewSwitch = $('net-preview');

function syncCanvasPreviewControls() {
  const house = canvas.classList.contains('street-view');
  previewSwitch.textContent = netPreview ? 'Show GIF View' : 'Show Net View';
  $('grid').hidden = netPreview || house;
  const note = $('profile-note');
  if (house) note.textContent = 'House Preview shows the net mounted above a garage.';
  else if (!netPreview) note.textContent = 'GIF View shows the animation as flat pixels.';
  else note.textContent = model.calibrated
    ? 'Net View shows LED dots, glow, and estimated H6811 colors.'
    : 'Net View shows ' + modelId + ' LED dots and glow in standard RGB.';
  syncEditorCanvasLabel();
}

previewSwitch.addEventListener('click', () => {
  netPreview = !netPreview;
  if (canvas.classList.contains('street-view')) setStreetView(editorStreetView, false);
  else syncCanvasPreviewControls();
  draw();
});

function startingCanvasName() {
  return projectName(frames, frameNames);
}

function projectName(animation, names) {
  const index = animation.findIndex(frame => frame.some(Boolean));
  if (index === -1) return 'blank-canvas';

  const words = (typeof names?.[index] === 'string' ? names[index] : '').normalize('NFKC').toLowerCase().match(/\p{L}[\p{L}\p{M}\p{N}]*|\p{N}+/gu);
  if (words) return [...words.join('-')].slice(0, 44).join('').replace(/-$/, '');

  let hash = 2166136261;
  for (const pixel of animation[index]) hash = Math.imul(hash ^ pixel, 16777619);
  return 'custom-canvas-' + (hash >>> 0).toString(16).padStart(8, '0');
}

function gifFilename(name = startingCanvasName()) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
  return name + '-' + WIDTH + 'x' + HEIGHT + '-video-' + timestamp + '-' + suffix + '.gif';
}

function downloadAnimation(animation, frameRate, filename) {
  const outputFrames = model.calibrated ? animation.map(frame => frame.map(calibrateVideoColor)) : animation;
  const bytes = encodeGif(outputFrames, WIDTH, HEIGHT, frameRate);
  downloadGifBytes(bytes, filename);
  if (animation !== frames) return;
  const profile = model.calibrated ? 'H6811 Video Calibrated' : 'standard RGB';
  save('Exported a ' + gridLabel() + ' GIF with ' + profile + ' colors (' + (bytes.length / 1024).toFixed(1) + ' KB).', filename);
}

function downloadGifBytes(bytes, filename) {
  downloadFile(new Blob([bytes], { type: 'image/gif' }), filename);
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function encodeSocialGif() {
  const size = 1080;
  const margin = 32;
  const background = 0x080910;
  const preview = document.createElement('canvas');
  preview.width = preview.height = size;
  const ctx = preview.getContext('2d', { willReadFrequently: true });
  const scale = (size - 2 * margin) / Math.max(WIDTH, HEIGHT);
  const left = (size - WIDTH * scale) / 2;
  const top = (size - HEIGHT * scale) / 2;

  // Use extra stops in the shadows to keep the shape of the LED glow.
  const levels = [0, 16, 38, 76, 145, 205, 255];
  // Red and green keep seven levels. Blue uses five so the palette fits in a GIF.
  const blueLevels = [0, 23, 65, 150, 255];
  const palette = [background, 0x20212a];
  for (const r of levels) {
    for (const g of levels) {
      for (const b of blueLevels) palette.push((r << 16) | (g << 8) | b);
    }
  }
  const nearest = levels => Uint8Array.from({ length: 256 }, (_, value) =>
    levels.reduce((best, level, index) =>
      Math.abs(value - level) < Math.abs(value - levels[best]) ? index : best, 0));
  const redGreen = nearest(levels);
  const blue = nearest(blueLevels);
  const pixels = new Uint8Array(size * size);

  return encodeIndexedGif(frames.length, size, size, fps, palette, index => {
    ctx.fillStyle = '#080910';
    ctx.fillRect(0, 0, size, size);
    paintLedDots(ctx, frames[index], scale, left, top);
    const rgba = ctx.getImageData(0, 0, size, size).data;
    for (let pixel = 0, channel = 0; pixel < pixels.length; pixel++, channel += 4) {
      const r = rgba[channel];
      const g = rgba[channel + 1];
      const b = rgba[channel + 2];
      const color = (r << 16) | (g << 8) | b;
      if (color === background) pixels[pixel] = 0;
      else if (color === 0x20212a) pixels[pixel] = 1;
      else pixels[pixel] = 2 + (redGreen[r] * levels.length + redGreen[g]) * blueLevels.length + blue[b];
    }
    return pixels;
  });
}

const exportOptions = $('export-options');
const exportOptionsToggle = exportOptions.querySelector('summary');
document.addEventListener('click', event => {
  if (exportOptions.open && !exportOptions.contains(event.target)) exportOptions.open = false;
});
exportOptions.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !exportOptions.open) return;
  exportOptions.open = false;
  exportOptionsToggle.focus();
});

for (const [id, olderApps] of [['animation-json-export', false], ['animation-legacy-export', true]]) {
  $(id).addEventListener('click', () => {
    try {
      const art = writeAnimationArt(frames, WIDTH, HEIGHT, olderApps);
      downloadFile(new Blob([JSON.stringify(art)], { type: 'application/json' }), gifFilename().replace(/\.gif$/, '-animation.json'));
      exportOptions.open = false;
      announce('Downloaded animation JSON.');
    } catch (error) { announce(error.message); }
  });
}

$('social-export').addEventListener('click', () => {
  exportOptions.open = false;
  exportOptionsToggle.focus();
  try {
    downloadGifBytes(encodeSocialGif(), gifFilename().replace(/\.gif$/, '-social.gif'));
    announce('Downloaded a 1080 × 1080 social GIF.');
  } catch (_) {
    announce('Could not export the social GIF. Try a shorter animation.');
  }
});

$('export').addEventListener('click', () => {
  if (requestGif('timeline', () => downloadAnimation(frames, fps, gifFilename()))) aiTutorial.complete();
});

const scrollInput = $('scroll-message');
const scrollCategory = $('scroll-category');
const scrollEffect = $('scroll-effect');
let scrollPreviewEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let scrollPreviewTimer = 0;
let scrollIndex = 0;
let scrollSettings;

function stopScrollPreview() {
  clearInterval(scrollPreviewTimer);
  scrollPreviewTimer = 0;
}

function paintScrollPreview() {
  if (!scrollSettings) {
    paintPlaybackPreview($('scroll-canvas'), empty());
    return;
  }
  const { message, color, effect, intensity, rate } = scrollSettings;
  paintPlaybackPreview($('scroll-canvas'), buildScrollFrame(message, color, effect, intensity, rate, scrollIndex, WIDTH, HEIGHT));
}

function refreshScrollPreview(restart = false) {
  stopScrollPreview();
  const playButton = $('scroll-play');
  const downloadButton = $('scroll-download');
  const restartButton = $('scroll-restart');
  playButton.setAttribute('aria-pressed', 'false');
  playButton.textContent = 'Play preview';
  try {
    const color = parseInt($('scroll-color').value.slice(1), 16);
    if (!color) throw new Error('Choose a lit text color. Black turns the LEDs off.');
    const message = buildScrollMessage(scrollInput.value);
    const rate = Number($('scroll-speed').value);
    const total = scrollFrameCount(message, rate, WIDTH);
    const initial = !scrollSettings;
    scrollSettings = {
      message, color, rate, total,
      effect: scrollEffects[scrollCategory.value][Number(scrollEffect.value)],
      intensity: Number($('scroll-intensity').value)
    };
    const showStart = scrollPreviewEnabled ? 0 : WIDTH - 1 - Math.floor((WIDTH - Math.min(WIDTH, message.width)) / 2);
    scrollIndex = restart || initial || scrollIndex >= total ? showStart : scrollIndex;
    scrollInput.removeAttribute('aria-invalid');
    promptFeedback('scroll-feedback', '');
    describeDownload('scroll', 'Scrolling text', total, rate);
    playButton.disabled = downloadButton.disabled = restartButton.disabled = false;
    paintScrollPreview();
    if (scrollPreviewEnabled) {
      playButton.setAttribute('aria-pressed', 'true');
      playButton.textContent = 'Pause preview';
      scrollPreviewTimer = setInterval(() => {
        scrollIndex = (scrollIndex + 1) % total;
        paintScrollPreview();
      }, 1000 / rate);
    }
  } catch (error) {
    scrollSettings = null;
    scrollInput.setAttribute('aria-invalid', 'true');
    promptFeedback('scroll-feedback', error.message, true);
    $('scroll-info').textContent = '';
    $('scroll-delivery').querySelector('.delivery-result').hidden = true;
    playButton.disabled = downloadButton.disabled = restartButton.disabled = true;
    paintScrollPreview();
  }
}

function loadScrollVariations() {
  scrollEffect.replaceChildren(...scrollEffects[scrollCategory.value].map(([name], index) => new Option(name, index)));
}

for (const category of Object.keys(scrollEffects)) scrollCategory.add(new Option(category, category));
loadScrollVariations();
scrollCategory.addEventListener('change', () => {
  loadScrollVariations();
  refreshScrollPreview();
});
for (const id of ['scroll-effect', 'scroll-speed', 'scroll-intensity', 'scroll-color']) {
  $(id).addEventListener('input', () => refreshScrollPreview());
}
scrollInput.addEventListener('input', () => refreshScrollPreview(true));

for (const [emoji, [name]] of scrollEmoji) {
  const button = document.createElement('button');
  button.className = 'button compact';
  button.type = 'button';
  button.textContent = emoji;
  button.setAttribute('aria-label', 'Insert ' + name);
  button.title = name;
  button.addEventListener('click', () => {
    scrollInput.setRangeText(emoji, scrollInput.selectionStart, scrollInput.selectionEnd, 'end');
    refreshScrollPreview(true);
    scrollInput.focus();
    save();
  });
  $('scroll-emoji').append(button);
}

$('scroll-play').addEventListener('click', () => {
  scrollPreviewEnabled = !scrollPreviewEnabled;
  refreshScrollPreview();
});
$('scroll-restart').addEventListener('click', () => refreshScrollPreview(true));
$('scroll-download').addEventListener('click', () => {
  if (!scrollSettings) return;
  const { message, color, effect, intensity, rate, total } = scrollSettings;
  requestGif('scroll', () => {
    const animation = Array.from({ length: total }, (_, index) => buildScrollFrame(message, color, effect, intensity, rate, index, WIDTH, HEIGHT));
    downloadAnimation(animation, rate, gifFilename(scrollBaseName()));
  });
});

function scrollBaseName() {
  const words = scrollInput.value.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().match(/[a-z0-9]+/g);
  return words?.join('-').slice(0, 44) || 'scrolling-text';
}

const streetPreviewDraws = { canvas: draw, 'preset-preview': paintPresetPreview, 'scroll-canvas': paintScrollPreview };
document.querySelectorAll('[data-street-view]').forEach(button => {
  button.addEventListener('click', () => {
    const preview = button.dataset.streetView;
    const enabled = !$(preview).classList.contains('street-view');
    setStreetView(button, enabled);
    streetPreviewDraws[preview]();
  });
});

function applyModelLayout(project) {
  $('net-model').value = modelId;
  $('light-profile').textContent = lightModelSummary(modelId);
  $('light-canvas').textContent = lightCanvasSummary(modelId);
  $('editor-size').textContent = gridLabel() + ' pixels';
  $('model-compatibility').hidden = !model.curtain;
  $('import-device').textContent = model.name;
  document.querySelectorAll('[data-street-view]').forEach(button => {
    button.hidden = Boolean(model.curtain);
    if (model.curtain && $(button.dataset.streetView).classList.contains('street-view')) setStreetView(button, false);
  });
  presetCategory.replaceChildren(...Object.keys(currentPresetCatalog()).map(category => new Option(category, category)));
  const scrollCanvas = $('scroll-canvas');
  scrollCanvas.setAttribute('aria-label', WIDTH + ' by ' + HEIGHT + ' LED preview of the scrolling message');
  for (const [target, scale] of [[canvas, 20], [$('preset-preview'), 10], [scrollCanvas, 20]]) {
    target.width = WIDTH * scale;
    target.height = target.classList.contains('street-view')
      ? Math.round(target.width * streetViewHeight / streetViewWidth) : HEIGHT * scale;
  }

  for (const id of draftFields) {
    if (id === 'scroll-effect') loadScrollVariations();
    const field = $(id);
    field.value = project.draft?.[id] ?? defaultDraft.get(id);
    if (field instanceof HTMLSelectElement && field.selectedIndex < 0) field.selectedIndex = 0;
  }
  $('preset-load').textContent = $('preset-placement').value === 'replace' ? 'Replace with preset' : 'Add preset';
  syncPromptIdeaAction();
  syncCanvasPreviewControls();
}

function showProject(nextModel, savedProject, nextMode) {
  stop();
  stopScrollPreview();
  stopPresetPreview();
  inspirationRequest?.abort();
  modelId = nextModel;
  model = lightModels.get(nextModel);
  WIDTH = model.width;
  HEIGHT = model.height;
  history.length = 0;
  keyboard = pointer = null;
  scrollSettings = selectedPreset = null;
  $('frames').replaceChildren();
  const project = loadProject(savedProject);
  applyProject(project, nextMode);
}

function applyProject(project, mode, resumeTutorial = false) {
  $('built-prompt').hidden = true;
  $('built-prompt').value = '';
  artData.value = typeof project.response === 'string' ? project.response : '';
  promptCopyRequest++;
  importedEdit = null;
  $('apply-feedback').textContent = '';
  $('prompt-extras').open = false;
  resetCheckedArt();
  promptFeedback('copy-feedback', '');
  promptFeedback('prompt-idea-feedback', '');
  applyModelLayout(project);
  requestedStory = null;
  storyEditor.restore(project.story);
  if (resumeTutorial) aiTutorial.restoreWorkflow();
  if (project.presetTitle || mode === 'preset') renderPresetCategory(project.presetTitle);
  setCreationMode(mode);
  refresh();
  if (mode === 'prompt' && project.starter && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
}

function rememberPreferredModel(id = modelId) {
  try {
    sessionStorage.setItem(preferenceKey, id);
    localStorage.setItem(preferenceKey, id);
  } catch (_) {
    projectStatus('Could not remember the selected model.');
  }
}

$('net-model').addEventListener('change', event => {
  const next = event.target.value;
  if (!lightModels.has(next) || next === modelId) return;
  rememberPreferredModel(next);
  switchProject(async () => {
    const project = await activeProject(next);
    showProject(next, project, creationMode);
    rememberPreferredModel();
    announce('Switched to ' + modelId + ' (' + gridLabel() + ').');
  });
});

const deleteProjectDialog = $('delete-project-dialog');
const deleteProjectChoice = $('delete-project-choice');
const confirmDeleteProject = $('confirm-delete-project');

function setDeleteProjectError(message = '') {
  const error = $('delete-project-error');
  error.textContent = message;
  error.hidden = !message;
}

function openDeleteProjectDialog(saved) {
  deleteProjectChoice.replaceChildren(new Option('Choose a project', ''), ...saved.projects.map(projectOption));
  confirmDeleteProject.disabled = true;
  $('delete-project-description').textContent = 'This permanently removes the selected project from this browser.';
  setDeleteProjectError();
  deleteProjectDialog.showModal();
  $('cancel-delete-project').focus();
}

function showBlankProject() {
  showProject(modelId, { frames: [empty()], frameNames: [''], selected: 0, fps: 6 }, 'draw');
}

$('cancel-delete-project').addEventListener('click', () => deleteProjectDialog.close());
deleteProjectChoice.addEventListener('change', () => {
  confirmDeleteProject.disabled = !deleteProjectChoice.value;
  const entry = catalog.projects.find(project => project.id === deleteProjectChoice.value);
  $('delete-project-description').textContent = entry
    ? 'Delete ' + entry.filename + ' (' + entry.model + ') from this browser?'
    : 'This permanently removes the selected project from this browser.';
  setDeleteProjectError();
});
$('delete-project-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = deleteProjectChoice.value;
  if (!id) return;
  const saved = catalog;
  const entry = saved.projects.find(project => project.id === id);
  if (!entry) {
    setDeleteProjectError('This project is no longer available in browser storage.');
    renderRecentProjects(saved);
    return;
  }

  confirmDeleteProject.disabled = true;
  try {
    await pendingSave;
    await projectStore.remove(entry);
  } catch {
    confirmDeleteProject.disabled = false;
    setDeleteProjectError('Could not delete this project. Check storage or reopen the list.');
    return;
  }

  if (sessionProjects.get(entry.model)?.id === id) sessionProjects.delete(entry.model);
  if (projectId === id) showBlankProject();
  await refreshCatalog();
  deleteProjectDialog.close();
  projectStatus('Deleted ' + entry.filename + '.');
});

const projectFile = $('project-file');
const projectFileFormat = 'netlight-studio-project';
const projectFileVersion = 2;
const projectFileSizeLimit = 4_000_000;

async function downloadProject(legacy) {
  const { filename, project } = currentProjectSnapshot();
  const file = { format: projectFileFormat, version: legacy ? 1 : projectFileVersion, model: modelId, filename, project };
  project.frameNames = project.frameNames.slice();
  if (legacy) project.frames = encodeTimeline(project.frames);
  else {
    const raw = projectCodec.pack(project.frames, model);
    project.frames = projectCodec.portable(await projectCodec.compress(raw).catch(() => raw));
  }
  const name = filename.replace(/\.gif$/i, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-');
  downloadFile(new Blob([JSON.stringify(file)], { type: 'application/json' }), name + '.netlight.json');
  projectStatus('Downloaded project JSON.');
}

async function parseProjectFile(contents) {
  let file;
  try {
    file = JSON.parse(contents);
  } catch (_) {
    throw new Error('This file does not contain valid JSON.');
  }
  if (file?.format !== projectFileFormat) throw new Error('Choose a Netlight Studio project JSON file.');
  if (![1, projectFileVersion].includes(file.version)) throw new Error('This project file version is not supported.');
  if (!lightModels.has(file.model)) throw new Error('This project uses an unsupported light model.');

  const data = file.project;
  if (file.version === 2 && data) {
    data.frames = await projectCodec.fromFile(data.frames, lightModels.get(file.model));
  }
  if (!data || typeof file.filename !== 'string' || !file.filename.trim() ||
      !Array.isArray(data.frames) || !Array.isArray(data.frameNames) ||
      data.frameNames.length !== data.frames.length || data.frameNames.some(name => typeof name !== 'string') ||
      !Number.isInteger(data.selected) || data.selected < 0 || data.selected >= data.frames.length ||
      ![2, 4, 6, 8, 10, 12, 15, 20].includes(data.fps) || !creationModes.includes(data.mode) ||
      !data.draft || typeof data.draft !== 'object' || Array.isArray(data.draft) ||
      draftFields.some(field => typeof data.draft[field] !== 'string') ||
      typeof data.response !== 'string' ||
      (data.presetTitle !== undefined && typeof data.presetTitle !== 'string') ||
      (data.exportedFilename !== undefined && typeof data.exportedFilename !== 'string')) {
    throw new Error('This project file has missing or invalid project settings.');
  }

  const entry = {
    id: createProjectId(), model: file.model, filename: file.filename, edited: Date.now(),
    project: {
      frames: data.frames, frameNames: data.frameNames, selected: data.selected, fps: data.fps,
      mode: data.mode, sample: data.sample === true, story: data.story, draft: Object.fromEntries(draftFields.map(key => [key, data.draft[key]])),
      response: data.response, presetTitle: data.presetTitle, exportedFilename: data.exportedFilename ?? file.filename
    }
  };
  const project = file.version === 1 ? decodeProject(entry) : { ...entry.project, id: entry.id };
  if (!project) throw new Error('The project frames do not fit the selected light model.');
  return { entry, project };
}

const importProjectDialog = $('import-project-dialog');
const importProjectForm = $('import-project-form');

function importProjectError(message = '') {
  const error = $('import-project-error');
  error.textContent = message;
  error.hidden = !message;
}

$('cancel-import-project').addEventListener('click', () => importProjectDialog.close());
projectFile.addEventListener('change', () => importProjectError());

importProjectForm.addEventListener('submit', async event => {
  event.preventDefault();
  const file = projectFile.files[0];
  if (!file) return;
  if (file.size > projectFileSizeLimit) {
    importProjectError('This project file is too large to import.');
    return;
  }

  let contents;
  try {
    contents = await file.text();
  } catch (_) {
    importProjectError('This project file could not be read.');
    return;
  }
  if (!importProjectDialog.open || projectFile.files[0] !== file) return;
  let imported;
  try {
    imported = await parseProjectFile(contents);
  } catch (error) {
    importProjectError(error.message);
    return;
  }
  if (!importProjectDialog.open || projectFile.files[0] !== file) return;
  if (await saveImportedProject(imported, importProjectError)) importProjectDialog.close();
});

async function saveImportedProject({ entry, project }, reportError) {
  let success = false;
  await switchProject(async () => {
    try {
      const meta = await projectStore.write(entry, project);
      project.revision = meta.revision;
    } catch {
      reportError('The browser could not save this project. Check available browser storage and try again.');
      return;
    }
    showProject(entry.model, project, project.mode);
    rememberPreferredModel();
    await refreshCatalog();
    projectStatus('Imported ' + entry.filename + '.');
    success = true;
  });
  return success;
}

const projectModelFilter = $('project-model-filter');
projectModelFilter.append(new Option('All models', ''), ...Array.from(lightModels.keys(), id => new Option(id, id)));
recentProjects.addEventListener('click', () => {
  recentDialog.showModal();
  $('recent-save-status').textContent = $('project-status').textContent ||
    (unsaved ? 'Saving…' : projectId ? 'Saved in this browser.' : 'No saved project is open.');
  $('project-backups').open = unsaved;
  renderRecentProjects();
});
$('project-search').addEventListener('input', () => renderRecentProjects());
projectModelFilter.addEventListener('change', () => renderRecentProjects());
for (const dialog of [importProjectDialog, deleteProjectDialog]) {
  dialog.addEventListener('close', () => recentProjects.focus());
}
recentDialog.addEventListener('click', event => {
  const button = event.target.closest('[data-project-action], [data-project-id]');
  if (!button) return;
  const id = button.dataset.projectAction;
  if (id === 'download' || id === 'legacy') {
    recentDialog.close();
    downloadProject(id === 'legacy').catch(() => projectStatus('Download failed. Please retry.'));
    return;
  }
  if (id !== 'persist') recentDialog.close();
  if (id === 'new') {
    switchProject(() => {
      showBlankProject();
      save('Started a new project.');
    });
    return;
  }
  if (id === 'persist') {
    navigator.storage.persist().then(ok => projectStatus(ok ? 'Persistent storage granted.' :
      'Persistence was not granted. Download a backup.')).catch(() => projectStatus('Persistence unavailable.'));
    return;
  }
  if (id === 'import') {
    importProjectForm.reset();
    importProjectError();
    importProjectDialog.showModal();
    projectFile.focus();
    return;
  }
  if (id === 'delete') {
    openDeleteProjectDialog(catalog);
    return;
  }
  switchProject(async () => {
    const entry = catalog.projects.find(item => item.id === button.dataset.projectId);
    if (!entry) throw Error('Project no longer available');
    const project = await projectStore.read(entry.id);
    await projectStore.select({ ...entry, revision: project.revision });
    const mode = creationModes.includes(project.mode) ? project.mode : 'prompt';
    showProject(entry.model, project, mode);
    rememberPreferredModel();
    projectStatus();
    announce('Opened ' + entry.filename + '.');
  });
});

for (const id of draftFields) {
  $(id).addEventListener($(id) instanceof HTMLSelectElement ? 'change' : 'input', () => save());
}
usePromptIdea.addEventListener('click', () => save());
const defaultDraft = new Map(draftFields.map(id => [id, $(id).value]));
const projectsReady = (async () => {
  document.body.hidden = true;
  let initial;
  try {
    await projectStore.open(
      () => refreshCatalog().catch(() => storageWarning('Reload to refresh saved projects.')),
      (id, rev, bytes) => {
        const item = catalog.projects.find(entry => entry.id === id && entry.revision === rev);
        if (item) {
          item.bytes = bytes;
          displayUsage(catalog);
        }
      }
    );
    storageAvailable = true;
    await migrateLegacyProjects();
    await recoverPending();
    initial = await activeProject(modelId);
  } catch {
    storageWarning(storageAvailable ? 'Could not open the last project. Check Recent projects.' :
      'Browser storage is unavailable. Download project JSON before leaving.');
  } finally {
    document.body.hidden = false;
  }
  const project = loadProject(initial);
  creationMode = creationModes.includes(project.mode) ? project.mode : 'prompt';
  applyProject(project, creationMode, true);
  renderRecentProjects();
  announce(storageAvailable ? 'Ready.' : 'Session only. Download a backup.');
})();
