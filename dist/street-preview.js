'use strict';

const streetViewWidth = 800;
const streetViewHeight = 430;
const streetGarage = { x: 421, y: 221, width: 256, height: 112 };
const streetNet = {
  width: streetGarage.width * 9.4 / 16,
  y: streetGarage.y - 4
};
streetNet.x = streetGarage.x + (streetGarage.width - streetNet.width) / 2;

function drawStreetScene(ctx) {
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
  sky.addColorStop(0, '#121a30');
  sky.addColorStop(0.68, '#313a49');
  sky.addColorStop(1, '#202a32');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, streetViewWidth, streetViewHeight);
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  shape([[0, 224], [74, 204], [125, 216], [178, 193], [264, 221], [360, 191], [444, 219],
    [566, 198], [660, 219], [743, 194], [800, 207], [800, 346], [0, 346]], '#212e39');
  fir(37, 339, 221, '#17282c');
  fir(109, 343, 258, '#152629');
  fir(740, 336, 193, '#192a30');
  fir(786, 344, 245, '#142629');

  shape([[0, 333], [800, 333], [800, 389], [0, 389]], '#202d2c');
  shape([[streetGarage.x, 332], [streetGarage.x + streetGarage.width, 332], [743, 390], [385, 390]],
    '#3b4349', '#4c5154');
  shape([[0, 386], [800, 386], [800, 410], [0, 410]], '#464951');
  shape([[0, 403], [800, 403], [800, 430], [0, 430]], '#262d38', '#59606a');
  shape([[0, 397], [800, 397]], null, '#333b44');

  // Cedar-sided front gable, deep eaves, and an attached double garage.
  shape([[163, 333], [163, 153], [274, 68], [374, 147], [374, 333]], '#2b383d', '#687372');
  shape([[350, 333], [350, 173], [695, 173], [695, 333]], '#293338', '#65716e');
  for (let y = 169; y < 333; y += 13) shape([[164, y], [373, y]], null, '#3c4748');
  for (let y = 192; y < 333; y += 13) shape([[374, y], [694, y]], null, '#384547');
  shape([[148, 156], [273, 59], [394, 154], [380, 161], [273, 79], [160, 167]],
    '#202a35', '#818d8d');
  shape([[345, 177], [398, 131], [651, 131], [714, 177], [704, 188], [337, 188]],
    '#222c38', '#6b787a');
  shape([[351, 186], [704, 186]], null, '#8a9290');

  panel(207, 196, 73, 66, '#645849', '#89918b');
  shape([[207, 227], [280, 227]], null, '#232d35');
  shape([[243, 197], [243, 262]], null, '#232d35');
  panel(314, 231, 47, 102, '#20292f', '#7c8779');
  panel(321, 238, 29, 28, '#625746', '#495249');
  panel(161, 309, 18, 24, '#343e41', '#444f51');
  shape([[300, 333], [368, 333], [386, 384], [280, 384]], '#394348', '#565f5d');
  shape([[385, 223], [405, 223], [405, 332], [385, 332]], '#272e34', '#535e58');

  const { x, y, width, height } = streetGarage;
  panel(x - 7, y - 9, width + 14, height + 9, '#404a4e', '#747d7b');
  panel(x, y, width, height, '#27323b', '#636b72');
  for (let row = 1; row < 4; row++) {
    const panelY = y + height * row / 4;
    shape([[x, panelY], [x + width, panelY]], null, '#424e56');
  }
  for (let column = 0; column < 4; column++) {
    panel(x + 9 + column * 63, y + 12, 49, 16, '#1d2935', '#404955');
  }
  fir(121, 356, 88, '#1a2b29');
  fir(730, 348, 74, '#192a29');

  // Hang the modeled 9.4 ft net from the trim of the modeled 16 ft garage door.
  const netHeight = streetNet.width * 12 / 40;
  for (let i = 0; i <= 40; i += 2) {
    const column = streetNet.x + streetNet.width * i / 40;
    shape([[column, streetNet.y], [column, streetNet.y + netHeight]], null, '#34404b');
  }
  shape([[streetNet.x, streetNet.y], [streetNet.x + streetNet.width, streetNet.y]], null, '#586573');
}

function paintStreetPreview(target, frame) {
  const ctx = target.getContext('2d');
  ctx.save();
  const scale = target.width / streetViewWidth;
  ctx.scale(scale, scale);
  drawStreetScene(ctx);
  paintLedDots(ctx, frame, streetNet.width / WIDTH, streetNet.x, streetNet.y, false);
  ctx.restore();
}
