'use strict';

const streetViewWidth = 800;
const streetViewHeight = 430;
const streetGarage = { x: 421, y: 221, width: 256, height: 112 };
function streetNetBounds() {
  const width = streetGarage.width * model.feet / 16;
  return { width, x: streetGarage.x + (streetGarage.width - width) / 2, y: streetGarage.y - 4 };
}

function drawStreetScene(ctx, streetNet) {
  function shape(points, fill, stroke) {
    ctx.beginPath();
    for (const [index, [x, y]] of points.entries()) {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function panel(x, y, width, height, fill, outline) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = outline;
    ctx.strokeRect(x, y, width, height);
  }

  function fir(x, base, height, tint) {
    const top = base - height;
    const spread = height * 0.19;
    shape([
      [x, top], [x + spread * 0.55, top + height * 0.39], [x + spread * 0.25, top + height * 0.36],
      [x + spread * 0.82, top + height * 0.64], [x + spread * 0.38, top + height * 0.59],
      [x + spread, base - 13], [x + 3, base - 18], [x + 3, base], [x - 3, base],
      [x - 3, base - 18], [x - spread, base - 12], [x - spread * 0.38, top + height * 0.59],
      [x - spread * 0.82, top + height * 0.65], [x - spread * 0.25, top + height * 0.36],
      [x - spread * 0.55, top + height * 0.41]
    ], tint);
  }

  const sky = ctx.createLinearGradient(0, 0, 0, streetViewHeight);
  sky.addColorStop(0, '#171d29');
  sky.addColorStop(1, '#242c35');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, streetViewWidth, streetViewHeight);
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  fir(83, 343, 211, '#1c282e');
  fir(757, 344, 193, '#1c282e');

  shape([[0, 333], [800, 333], [800, 389], [0, 389]], '#20292a');
  shape([[streetGarage.x, 332], [streetGarage.x + streetGarage.width, 332], [743, 390], [385, 390]],
    '#2f373d');
  shape([[0, 386], [800, 386], [800, 410], [0, 410]], '#343b43');
  shape([[0, 403], [800, 403], [800, 430], [0, 430]], '#242b34');

  // Two-story front gable with an attached double garage.
  shape([[163, 333], [163, 124], [274, 39], [374, 118], [374, 333]], '#2b363a', '#505b5e');
  shape([[350, 333], [350, 173], [695, 173], [695, 333]], '#293338', '#4c585b');
  shape([[163, 205], [350, 205]], null, '#414d50');
  shape([[148, 127], [273, 30], [394, 125], [380, 132], [273, 50], [160, 138]],
    '#222c36', '#5c696e');
  shape([[345, 177], [398, 131], [651, 131], [714, 177], [704, 188], [337, 188]],
    '#242d37', '#546169');

  panel(196, 143, 48, 45, '#484746', '#5d6769');
  panel(276, 143, 48, 45, '#484746', '#5d6769');
  panel(199, 230, 74, 61, '#4e4945', '#5d6769');
  shape([[236, 230], [236, 291]], null, '#30383d');
  panel(314, 231, 47, 102, '#242d34', '#505b5e');
  panel(321, 238, 29, 28, '#4e4945', '#414b4e');
  shape([[300, 333], [368, 333], [386, 384], [280, 384]], '#30393d');

  const { x, y, width, height } = streetGarage;
  panel(x - 7, y - 9, width + 14, height + 9, '#363e45', '#535e64');
  panel(x, y, width, height, '#222b34', '#48535d');
  for (let row = 1; row < 4; row++) {
    const panelY = y + height * row / 4;
    shape([[x, panelY], [x + width, panelY]], null, '#303c46');
  }

  // Hang the selected net from the trim of the modeled 16 ft garage door.
  const netHeight = streetNet.width * HEIGHT / WIDTH;
  for (let i = 0; i <= WIDTH; i += 2) {
    const column = streetNet.x + streetNet.width * i / WIDTH;
    shape([[column, streetNet.y], [column, streetNet.y + netHeight]], null, '#2c3741');
  }
  shape([[streetNet.x, streetNet.y], [streetNet.x + streetNet.width, streetNet.y]], null, '#46535f');
}

function paintStreetPreview(target, frame) {
  const ctx = target.getContext('2d');
  ctx.save();
  const scale = target.width / streetViewWidth;
  ctx.scale(scale, scale);
  const streetNet = streetNetBounds();
  drawStreetScene(ctx, streetNet);
  paintLedDots(ctx, frame, streetNet.width / WIDTH, streetNet.x, streetNet.y, false, true);
  ctx.restore();
}
