'use strict';

function animationLinkInstructions(base, count, rate) {
  return [
    'Always include the complete animation alone in a fenced JSON block for manual import.',
    'If you have code execution, run the following Python with animation set to that same object.',
    'If it succeeds, put the exact result before the block as a clickable Markdown link labeled Open in Netlight Studio.',
    'Never guess or shorten a link. If unavailable or too large, give only the JSON block.',
    'import gzip, base64, json',
    'assert len(animation["frames"]) == ' + count,
    'data = dict(model="' + modelId + '", fps=' + rate + ', frameCount=' + count + ', animation=animation)',
    'raw = json.dumps(data, separators=(",", ":")).encode()',
    'payload = base64.urlsafe_b64encode(gzip.compress(raw, mtime=0)).rstrip(b"=").decode()',
    'runs = animation["background"] + [run for frame in animation["frames"] for run in frame]',
    'assert len(runs) <= 16384 and sum(len(run[2]) for run in runs) <= 240000',
    'assert len(raw) <= 262144 and len(payload) <= 4082',
    'assert gzip.decompress(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4))) == raw',
    'print("' + base + '#animation=v1." + payload)'
  ].join('\n');
}

async function decodeAnimationLink(hash) {
  if (hash.length > 4096 || !/^#animation=v1\.[\w-]+$/.test(hash)) throw Error('Invalid link');
  const binary = atob(hash.slice(14).replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const buffer = new Uint8Array(256 * 1024);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > buffer.length) {
      await reader.cancel();
      throw Error('Animation too large');
    }
    buffer.set(value, length);
    length += value.length;
  }
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
  const { model, fps, frameCount, animation } = data;
  if (Object.keys(data).length !== 4 || !lightModels.has(model) ||
      ![2, 4, 6, 8, 10, 12, 15, 20].includes(fps) ||
      !Number.isInteger(frameCount) || frameCount < 2 || frameCount > LIMIT) throw Error('Invalid settings');
  const version = identifyAnimationVersion(animation);
  if (version === 1) {
    if (!Array.isArray(animation.frames) || animation.frames.length !== frameCount || !Array.isArray(animation.background)) throw Error('Invalid frame');
    let runs = 0, pixels = 0;
    for (const group of [animation.background, ...animation.frames]) {
      if (!Array.isArray(group)) throw Error('Invalid frame');
      for (const run of group) {
        if (!Array.isArray(run) || run.length !== 3 || typeof run[2] !== 'string') throw Error('Invalid run');
        if (++runs > 16384 || (pixels += run[2].length) > 240000) throw Error('Animation too large');
      }
    }
  }
  const { width, height } = lightModels.get(model);
  const frames = loadPromptArt(JSON.stringify(animation), width, height);
  if (frames.length !== frameCount) throw Error('Invalid frame count');
  return { model, fps, width, height, frames, response: JSON.stringify(animation) };
}

function setupAnimationLinks() {
  const dialog = $('link-dialog');
  const details = $('link-details');
  const preview = $('link-preview');
  const playButton = $('link-play');
  const saveButton = $('link-save');
  let generation = 0;
  let timer;
  let linked;
  let index;

  function pause() {
    clearInterval(timer);
    timer = null;
    playButton.textContent = 'Play';
  }

  function drawFrame() {
    const ctx = preview.getContext('2d');
    const { frames, width } = linked;
    frames[index].forEach((color, i) => {
      ctx.fillStyle = cssColor(color);
      ctx.fillRect(i % width, Math.floor(i / width), 1, 1);
    });
    index = (index + 1) % frames.length;
  }

  function reportError(message) {
    $('link-error').textContent = message;
    $('link-error').hidden = !message;
  }

  async function openLink() {
    const hash = location.hash;
    if (!hash.startsWith('#animation=')) return;
    window.history.replaceState(window.history.state, '', location.pathname + location.search);
    const request = ++generation;
    pause();
    linked = null;
    reportError('');
    preview.hidden = playButton.hidden = saveButton.hidden = true;
    details.textContent = 'Checking animation…';
    if (!dialog.open) dialog.showModal();
    try {
      const result = await decodeAnimationLink(hash);
      if (request !== generation || !dialog.open) return;
      linked = result;
      const { model, fps, width, height, frames } = result;
      details.textContent = [model, width + ' × ' + height, frames.length + ' frames',
        fps + ' FPS', Number((frames.length / fps).toFixed(2)) + ' seconds'].join(' · ');
      preview.width = width;
      preview.height = height;
      index = 0;
      drawFrame();
      preview.hidden = playButton.hidden = saveButton.hidden = false;
    } catch (error) {
      if (request !== generation) return;
      if (error.message.startsWith('Unsupported animation')) { details.textContent = error.message; return; }
      details.textContent = 'Could not open this animation. Close this preview and paste the JSON into Create with AI.';
    }
  }

  playButton.onclick = () => {
    if (timer) return pause();
    timer = setInterval(drawFrame, 1000 / linked.fps);
    playButton.textContent = 'Pause';
  };
  saveButton.onclick = async () => {
    const { frames, fps, model, response } = linked;
    const id = createProjectId();
    const project = {
      id, frames, fps, selected: 0, mode: 'draw', draft: Object.fromEntries(defaultDraft),
      frameNames: frames.map(() => 'ChatGPT animation'), response
    };
    const entry = {
      id, model, edited: Date.now(), filename: 'chatgpt-' + model + '-' + id.slice(0, 6) + '.gif',
      project: { ...project, frames: encodeTimeline(frames) }
    };
    saveButton.disabled = true;
    try {
      if (await saveImportedProject({ entry, project }, reportError)) dialog.close();
    } finally {
      saveButton.disabled = false;
    }
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    generation++;
    pause();
    linked = null;
  });
  window.addEventListener('hashchange', openLink);
  openLink();
}

projectsReady.then(setupAnimationLinks);
