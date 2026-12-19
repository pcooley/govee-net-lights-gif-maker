'use strict';

// Isolated transport experiment. The editor and its storage are never initialized here.
let WIDTH, HEIGHT;
const LIMIT = 60;
const gridLabel = () => WIDTH + ' × ' + HEIGHT;

async function decodeAnimation(hash) {
  if (hash.length > 8206 || !/^#animation=v1\.[\w-]+$/.test(hash)) throw Error('Invalid link');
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
  const { model, fps, frameCount, animation } = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length))
  );
  if (!lightModels.has(model) || ![2, 4, 6, 8, 10, 12, 15, 20].includes(fps) ||
      !Array.isArray(animation?.frames) || animation.frames.length !== frameCount ||
      !Array.isArray(animation.background) || frameCount < 2 || frameCount > LIMIT ||
      Object.keys(animation.palette || {}).length > 12) throw Error('Invalid settings');
  const { width, height } = lightModels.get(model);
  WIDTH = width;
  HEIGHT = height;
  return { model, fps, width, height, frames: loadPromptArt(JSON.stringify(animation)) };
}

async function preview() {
  const status = document.querySelector('p');
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const { model, fps, width, height, frames } = await decodeAnimation(hash);
    const canvas = document.querySelector('canvas');
    const scale = Math.floor(640 / width);
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    let index = 0;
    function draw() {
      frames[index].forEach((pixel, i) => {
        ctx.fillStyle = '#' + pixel.toString(16).padStart(6, '0');
        ctx.fillRect(i % width * scale, Math.floor(i / width) * scale, scale, scale);
      });
      index = (index + 1) % frames.length;
    }
    status.textContent = [model, gridLabel(), frames.length + ' frames', fps + ' FPS', frames.length / fps + ' seconds'].join(' · ');
    draw();
    const play = document.querySelector('button');
    play.hidden = false;
    let timer;
    play.onclick = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      } else {
        timer = setInterval(draw, 1000 / fps);
      }
      play.textContent = timer ? 'Pause' : 'Play';
    };
  } catch {
    status.textContent = 'Could not open this link. Copy the animation JSON into Create with AI.';
  }
}

preview();
