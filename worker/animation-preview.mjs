import compactArt from '../dist/compact-art.js';
import lightModels from '../dist/light-models.js';
import projectCodec from '../dist/project-codec.js';

const fields = ['model', 'fps', 'frameCount', 'animation'];
const speeds = [2, 4, 6, 8, 10, 12, 15, 20];
const invalid = (path, message) => ({ ok: false, error: { code: 'invalid_input', path, message } });

// Takes parsed JSON. A transport must enforce its raw request limit before parsing.
export function prepareAnimationPreview(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !fields.includes(key))) {
    return invalid('$', 'Submit model, fps, frameCount, and animation.');
  }
  const { model, fps, frameCount, animation } = input;
  const profile = lightModels.get(model);
  if (!profile) return invalid('model', 'Choose a supported Govee model.');
  if (!speeds.includes(fps)) return invalid('fps', 'Choose 2, 4, 6, 8, 10, 12, 15, or 20 FPS.');
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 120) {
    return invalid('frameCount', 'Choose a whole number from 2 to 120.');
  }
  if (!animation || animation.format !== 'netlight-studio-animation' || animation.version !== 2) {
    return invalid('animation', 'Submit a named Netlight Studio compact version 2 animation.');
  }
  if (animation.frameCount !== frameCount) {
    return invalid('animation.frameCount', 'Match the requested frameCount.');
  }

  let frames;
  try {
    frames = compactArt.renderCompactArt(animation, profile.width, profile.height);
  } catch (error) {
    const detail = /^Compact v2 (.+?): (.*)$/.exec(error.message);
    if (!detail) throw error;
    return invalid(detail[1] === '$' ? 'animation' : 'animation.' + detail[1], detail[2]);
  }

  return {
    ok: true, model, fps, frameCount, durationSeconds: frameCount / fps,
    animation, pixels: projectCodec.pack(frames, profile)
  };
}
