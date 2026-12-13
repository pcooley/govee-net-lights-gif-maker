'use strict';

// Five-bit rows for a compact, uppercase seven-pixel font.
const scrollFont = {
  A:'0E11111F111111', B:'1E11111E11111E', C:'0F10101010100F', D:'1E11111111111E',
  E:'1F10101E10101F', F:'1F10101E101010', G:'0F10101711110F', H:'1111111F111111',
  I:'0E04040404040E', J:'0702020212120C', K:'11121418141211', L:'1010101010101F',
  M:'111B1515111111', N:'11191513111111', O:'0E11111111110E', P:'1E11111E101010',
  Q:'0E11111115120D', R:'1E11111E141211', S:'0F10100E01011E', T:'1F040404040404',
  U:'1111111111110E', V:'11111111110A04', W:'11111115151B11', X:'11110A040A1111',
  Y:'11110A04040404', Z:'1F01020408101F',
  0:'0E11131519110E', 1:'040C040404040E', 2:'0E11010204081F', 3:'1E01010601011E',
  4:'02060A121F0202', 5:'1F101E0101011E', 6:'0E10101E11110E', 7:'1F010204080808',
  8:'0E11110E11110E', 9:'0E11110F01010E',
  '!':'04040404040004', '?':'0E110102040004', '.':'00000000000C0C', ',':'00000000000C08',
  ':':'000C0C000C0C00', ';':'000C0C00000C08', '-':'0000000E000000', '_':'0000000000001F',
  '+':'0004041F040400', '=':'00001F001F0000', '/':'01010204081010', '\\':'10100804020101',
  '(': '02040808080402', ')':'08040202020408', '[':'0E08080808080E', ']':'0E02020202020E',
  '&':'0C12140A15120D', '@':'0E11171716100F', '#':'0A0A1F0A1F0A0A', '%':'19190204081313',
  "'":'0C0C0800000000', '"':'0A0A0000000000', '¡':'04000404040404', '¿':'0400040810110E'
};

const scrollAccents = {
  '\u0300': [[-1,0],[0,1]], '\u0301': [[1,0],[0,1]], '\u0302': [[0,0],[-1,1],[1,1]],
  '\u0303': [[-1,1],[0,0],[1,1],[2,0]], '\u0304': [[-1,1],[0,1],[1,1]],
  '\u0306': [[-1,0],[0,1],[1,0]], '\u0307': [[0,1]], '\u0308': [[-1,1],[1,1]],
  '\u030a': [[0,0],[-1,1],[1,1]], '\u030c': [[-1,0],[0,1],[1,0]],
  '\u0327': [[0,10],[-1,11]], '\u0328': [[1,10],[0,11]]
};

const scrollEmoji = new Map([
  ['😀', ['Smile', '.yyyyy./yyyyyyy/ynyyyny/yyyyyyy/ynwwwny/yynnnyy/.yyyyy.']],
  ['😎', ['Sunglasses', '.yyyyy./yyyyyyy/nnnynnn/ynyyny./yyyyyyy/yyynnny/.yyyyy.']],
  ['❤', ['Heart', '.rr.rr./rrrrrrr/rrrrrrr/.rrrrr./..rrr../...r...']],
  ['⭐', ['Star', presetSprites.star]],
  ['✨', ['Sparkles', '...y..w/...y.www/yyyyy.w/..yyy../.y...y./w....../ww.....']],
  ['🎉', ['Party popper', '...c..p/..w.y../..pc..y/.ay.../ayao.../oya..../oy.....']],
  ['🎈', ['Balloon', presetSprites.balloon]],
  ['🎂', ['Birthday cake', presetSprites.cake]],
  ['🎁', ['Gift', presetSprites.gift]],
  ['🕯', ['Candle', presetSprites.candle]],
  ['🎃', ['Pumpkin', presetSprites.pumpkin]],
  ['👻', ['Ghost', presetSprites.ghost]],
  ['🎄', ['Christmas tree', presetSprites.tree]],
  ['⛄', ['Snowman', presetSprites.snowman]],
  ['❄', ['Snowflake', presetSprites.flake]],
  ['🌙', ['Crescent moon', presetSprites.moon]],
  ['☀', ['Sun', 'y..y..y/..yyy../.yyyyy./yyyyyyy/.yyyyy./..yyy../y..y..y']],
  ['🌈', ['Rainbow', '..rrr../.rooor./royyyor/roygyor/roy.yor/ro...or']],
  ['🌸', ['Blossom', presetSprites.blossom]],
  ['🦋', ['Butterfly', presetSprites.butterfly]],
  ['🍀', ['Four-leaf clover', '.gg.gg./ggglggg/.gglgg./.gglgg./ggglggg/.ggggg./...g...']],
  ['🐱', ['Cat face', 'a.....a/aa...aa/aoa.aoa/aaaaaaa/anawana/aaapaaa/.aaaaa.']],
  ['🐟', ['Fish', presetSprites.fish]],
  ['🚀', ['Rocket', presetSprites.rocket]],
  ['🎵', ['Music note', presetSprites.music]]
]);

const scrollEffects = {
  'Winter': [['Soft Snow', 'fall', ['s','w']], ['Frost Twinkle', 'sparkle', ['s','c']], ['Aurora Drift', 'ribbon', ['t','l','b']]],
  'Halloween': [['Pumpkin Embers', 'rise', ['o','a']], ['Purple Wisps', 'ribbon', ['v','n']], ['Candy Sprinkle', 'confetti', ['o','v','p']]],
  'Diwali': [['Golden Sparks', 'sparkle', ['a','y']], ['Diyas at Dusk', 'lanterns', ['a','y','r']], ['Rangoli Border', 'border', ['p','c','a','v']]],
  'Hanukkah': [['Blue and Gold Twinkle', 'sparkle', ['b','y']], ['Candle Glow', 'lanterns', ['b','y','w']], ['Gelt Glimmer', 'rise', ['a','y']]],
  'Christmas': [['Soft Snowfall', 'fall', ['s','w']], ['Tree Lights', 'sparkle', ['r','g','y']], ['Peppermint Border', 'border', ['r','w']]],
  'Lunar New Year': [['Golden Glimmer', 'sparkle', ['a','y']], ['Lantern Drift', 'lanterns', ['r','o','y']], ['Red and Gold Confetti', 'confetti', ['r','a','y']]],
  'Birthdays & Parties': [['Party Twinkle', 'sparkle', ['p','y','c']], ['Balloon Drift', 'lanterns', ['p','c','v']], ['Confetti Drop', 'confetti', ['p','y','c','v']]],
  'Spring & Gardens': [['Falling Petals', 'fall', ['p','w']], ['Fireflies', 'rise', ['l','y']], ['Rainbow Border', 'border', ['r','o','y','g','c','v']]],
  'Ocean & Summer': [['Little Bubbles', 'rise', ['c','b']], ['Rolling Waves', 'ribbon', ['b','t','c']], ['Beach Sparkle', 'sparkle', ['a','y','c']]],
  'Retro Arcade': [['Pixel Stars', 'sparkle', ['n','s','v']], ['Neon Ribbon', 'ribbon', ['p','c','v']], ['Bonus Pixels', 'confetti', ['p','y','g','c']]]
};

const scrollCharacterLimit = 80;
const scrollSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const scrollCharacterAliases = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', 'ß': 'SS', 'Æ': 'AE', 'æ': 'AE', 'Œ': 'OE', 'œ': 'OE' };

function buildScrollMessage(value) {
  const trimmed = value.trim();
  const letters = scrollSegmenter ? Array.from(scrollSegmenter.segment(trimmed), item => item.segment)
    : trimmed.match(/\P{Mark}\p{Mark}*|\p{Mark}+/gu) || [];
  if (letters.length > scrollCharacterLimit) throw new Error('Use up to ' + scrollCharacterLimit + ' characters.');
  const pixels = [];
  const unsupported = new Set();
  let width = 0;

  for (const character of letters) {
    if (/^\s+$/.test(character)) {
      width += 3;
      continue;
    }
    const emoji = scrollEmoji.get(character.replace(/[\ufe0e\ufe0f]/g, ''));
    if (emoji) {
      const rows = emoji[1].split('/');
      rows.forEach((row, y) => [...row].forEach((key, x) => {
        if (presetColors[key]) pixels.push([width + x, 3 + y, presetColors[key]]);
      }));
      width += Math.max(...rows.map(row => row.length)) + 1;
      continue;
    }

    const [base, ...accents] = character.normalize('NFD');
    const glyphs = scrollCharacterAliases[character] || (/^[a-z]$/.test(base) ? base.toUpperCase() : base);
    if ([...glyphs].some(letter => !Object.hasOwn(scrollFont, letter)) ||
        accents.some(accent => !Object.hasOwn(scrollAccents, accent))) {
      unsupported.add(character);
      continue;
    }

    for (const letter of glyphs) {
      const rows = scrollFont[letter].match(/../g).map(row => parseInt(row, 16));
      const columns = [0, 1, 2, 3, 4].filter(x => rows.some(row => row & (16 >> x)));
      const left = accents.length ? 0 : columns[0];
      const right = accents.length ? 4 : columns.at(-1);
      rows.forEach((row, y) => {
        for (let x = left; x <= right; x++) {
          if (row & (16 >> x)) pixels.push([width + x - left, y + 3, 0]);
        }
      });
      for (const accent of accents) for (const [x, y] of scrollAccents[accent]) pixels.push([width + 2 + x, y, 0]);
      width += right - left + 2;
    }
  }

  if (unsupported.size) throw new Error('These characters are not available on the net: ' + [...unsupported].join(' '));
  if (!pixels.length) throw new Error('Enter a message to preview.');
  return { width: width - 1, pixels };
}

function scrollFrameCount(message, rate, width = 40) {
  return width + message.width - 1 + rate;
}

function buildScrollFrame(message, textColor, effect, intensity, rate, index, width = 40, height = 12) {
  const frame = Array(width * height).fill(0);
  const [type, colors] = effect.slice(1);
  const cycleCount = Math.max(1, Math.round(scrollFrameCount(message, rate, width) / rate / 3));
  const phase = index * cycleCount / scrollFrameCount(message, rate, width) % 1;
  const put = (x, y, color) => {
    if (x >= 0 && x < width && y >= 0 && y < height) frame[y * width + x] = color;
  };

  const count = [0, 5, 9, 14, 21][intensity];
  for (let i = 0; i < count; i++) {
    const color = presetColors[colors[i % colors.length]];
    const wave = Math.sin((phase + i / 14) * 2 * Math.PI);
    const brightness = Math.round((0.18 + intensity * 0.11 + wave * 0.1) * 16) / 16;
    const ink = dim(color, brightness);
    let x = (i * 17) % width;
    let y = (i * 7 + Math.floor(i / 3)) % height;

    if (type === 'fall' || type === 'confetti') {
      x = (x + Math.floor(phase * width)) % width;
      y = (y + Math.floor(phase * height)) % height;
    } else if (type === 'rise') {
      y = (y + height - Math.floor(phase * height)) % height;
    } else if (type === 'lanterns') {
      x = (x + Math.floor(phase * width)) % width;
      y = i % 2 ? height - 2 : 1;
      put(x - 1, y, ink);
      put(x, y + 1, dim(ink, 0.6));
    } else if (type === 'ribbon' || type === 'border') {
      x = Math.floor(width * i / count);
      y = (i % 2 ? height - 2 : 1) + (type === 'ribbon' ? Math.round(wave) : 0);
      if (type === 'border') put(x + 1, y, dim(ink, 0.7));
    } else if (wave < -0.2) {
      continue;
    }
    put(x, y, ink);
  }

  if (index >= width + message.width - 1) return frame;
  const origin = width - 1 - index;
  const top = Math.floor((height - 12) / 2);
  for (const [x, y] of message.pixels) {
    const column = origin + x;
    if (column < -1 || column > width) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) put(column + dx, top + y + dy, 0);
    }
  }
  for (const [x, y, color] of message.pixels) put(origin + x, top + y, color || textColor);
  return frame;
}
