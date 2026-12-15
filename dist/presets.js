'use strict';

// Original sprites. Each letter is a palette color and a dot leaves that LED off.
const presetColors = {
  r: 0xc00000, o: 0xff6700, a: 0xffa000, y: 0xffdd35, g: 0x47ac3e,
  l: 0x97dc59, t: 0x00bfa8, c: 0x45dced, b: 0x367af0, n: 0x203974,
  v: 0x9a56e8, p: 0xf65191, w: 0xfff4df, s: 0x9dc7e2, d: 0x9a512b
};

const presetSprites = {
  snowman: '..www../.wwnwn./..www../.srsrs./wwwwwww/wwwnwww/.wwwww.',
  mitten: '..rrr../..rrrr./.rrrrr./rrrrrr./.rrrrr./.wwww./.wwww.',
  penguin: '..nnn../.nwnwn./.nnann./nwwwwwn/.nwwwn./..a.a..',
  cabin: '...a.../..ada../.addda./addddda/.dywyd./.dwdwd./.ddddd.',
  skate: '...ww./..wbw./.wbbw./wbbbbw/wwwwww/.s..s./ssssss',
  pine: '...l.../..glg../.gglgg./..ggg../.gglgg./ggggggg/...d...',
  mug: '.s.s.../......./rrrrr../rwwwryy/rwwwr.y/rrrrry./.rrr...',
  sled: '..r..../.rr..../rrrrrrr/.d...d./.yyyyyy',
  mountain: '....w...../...wsw..w./..sbss.wsw/.sbbbbsbbs/bbbbbbbbbb',
  flake: '..c.c../...w.../c..w..c/.wwwww./c..w..c/...w.../..c.c..',
  pumpkin: '...g.../.ooooo./ooooooo/oyoyoyo/oooyooo/oyyyyyo/.ooooo.',
  ghost: '..www../.wwwww./wwbwbww/wwwwwww/wwbwbww/wwwwwww/w.ww..w',
  bat: 'v.......v/vv..v..vv/vvvvvvvvv/.vvyvyvv./..vvvvv../...v.v...',
  cat: 'v....v./vn..nv./nnnnnn./nynynn./vnnpnv./.vvvv../..vn...',
  candy: 'r.....r/.royor./.oyyyo./.royor./r.....r',
  potion: '..yyy../...s.../..sss../.cctcc./.cttcc./cttttcc/.ccccc.',
  broom: '......d/....dd./..dd.../dd...../ayyy.../.aaa...',
  moon: '..yyy../.yyy.../yyy..../yyy..../.yyyy../..yyyy.',
  house: '...v.../..vvv../.vvvvv./vvvvvvv/.vyyvv./.vvyvv./.vvvvv.',
  spider: 'n..n..n/.n.n.n./..vvv../nvvwvvn/.vvyvv./n..v..n',
  diya: '...y.../..yay../...a.../a.....a/aaaaaaa/.odddo./..ooo..',
  lotus: '...p.../..ppp../p.pvp.p/ppvvvpp/.ppvpp./...g...',
  garland: 'g.....g/.g...g./..ggg../.ayaya./..o.o..',
  sweet: '...y.../..yyy../.yaoay./yayayay/.ooooo./..ooo..',
  bell: '...y.../..yyy../..yay../.yaaay./yyyyyyy/...o...',
  doorway: 'yyyyyyy/yrrrrry/yr...ry/yr...ry/yr...ry/yr...ry/yyyyyyy',
  candle: '..y../.yay./..a../.ccc./.cwc./.ccc./.ccc.',
  dreidel: '..c../..c../ccccc/cwbwc/cwwwc/.ccc./..c..',
  gelt: '.yyy./yaaay/yayay/yaaay/.yyy.',
  latke: '.ooooo./oaoaoao/oaawoao/oaoaoao/.ooooo.',
  doughnut: '.ppppp./ppooppy/po...op/po...op/ppooopp/.ooooo.',
  gift: '.p...p./..ppp../rrrrrrr/rrryrrr/rrryrrr/rrrrrrr',
  music: '....c../....cc./....c.c/....c../..ccc../.cccc../..cc...',
  window: 'sssssss/swcswws/swcswws/sssssss/swcswws/swcswws/sssssss',
  sock: 'wwww.../rrrr.../rrrr.../rrrrrr./rrrrrrr/.rrrrr.',
  sleigh: 'w......./...rr..r/..rrr.rr/rrrrrrrr/.yyyyyyy/..yyyyy.',
  deer: 'd.d...../.dd...../.dy...../..dddd../..ddddw./..d..d../.d...d..',
  tree: '...y.../..ggg../.gyrgg./..ggg../.rgcgg./ggggggg/...d...',
  cookie: '.ddd./dwawd/ddpdd/.ddd./ddddd/d.d.d',
  cane: '.rrrr./rw..r./wr..r./rw..../wr..../rw....',
  lantern: '..yyy../.rrrrr./rooroor/rooroor/.rrrrr./..yyy../...y...',
  envelope: 'rrrrrrr/ryrrryr/rryryrr/rrryrrr/rrryrrr/rrrrrrr',
  orange: '..gg.../.oooo../oooooo./oooyoo./.oooo..',
  dumpling: '...w.../..wyw../.wwyww./wwwwwww/.wwwww.',
  fish: '..cc..c/.ctctcc/cttwtc./.ctctcc/..cc..c',
  dragon: 'y...y.../.ryry.../rryrrry./rrryryrr/.rorrr../..y.y...',
  lion: 'o.....o/.ooooo./oyoyoyo/oopopoo/.yrrry./..ooo..',
  drum: '.yyyyy./rrrrrrr/ryrrryr/rrrrrrr/.yyyyy.',
  blossom: 'p..p..p/.ppppp./pppyppp/.ppppp./p..p..p',
  cake: '..y.y../..r.r../.wwwww./ppppppp/pwpwpwp/ppppppp',
  balloon: '.ppp./ppwpp/ppppp/.ppp./..p../..w../.w...',
  hat: '...p.../...v.../..vyv../..vyv../.vyvyv./yyyyyyy',
  cupcake: '...r.../..ppp../.ppwpp./ppppppp/.aaaaa./..aaa..',
  horn: '.....y./...yyy./.yyyy../yyyy.../y......',
  flag: 'rrrrrrr/rppppp./rpppp../rppp.../r....../r......',
  heart: '.pp.pp./ppppppp/ppppppp/.ppppp./..ppp../...p...',
  star: '...y.../...y.../yyyyyyy/.yyyyy./..yyy../.y...y.',
  spark: '.y./yyy/.y.',
  flower: '...p.../..ppp../.ppypp./..ppp../.g.g.g./..ggg../...g...',
  bee: '.w...w./..aaa../.ayaya./aaayaaa/.aaaaa./..a.a..',
  frog: '.g...g./gglglgg/.ggggg./gg...gg/.ggggg.',
  bunny: '.w...w./.s...s./.w...w./.wwwww./wwnwnww/.wwpww./..www..',
  butterfly: 'p.....p/pp...pp/ppp.ppp/.ppvpp./ppp.ppp/pp...pp',
  snail: '..ooo.../.oyyoo.g/oyoyoogg/oooooggg/.gggggg.',
  kite: '...p.../..pvp../.pvvpv./..pvp../...p.../..s..../...s...',
  boot: 'yy...../yy...../yy...../yyyyy../yyyyyy./ssssss.',
  bird: '..yy..../.yyny.../yyyyya../.yyyy.../..a.a...',
  cloud: '...cc...../..cwwc.cc./.cwwwwcwwc/cwwwwwwwwc/.cccccccc.',
  whale: '..s..s../....c.../b..cccc./bbbbbbbc/.bbbbw../..bbbb..',
  crab: 'rr....rr/.rr..rr./.rrrrrr./rwrwrwrr/.rrrrrr./.r.r.r..',
  octopus: '..ppp../.ppppp./ppwpwpp/ppppppp/.ppppp./p.p.p.p',
  boat: '...y.../...yy../...yyy./...y.../rrrrrrr/.rrrrr.',
  shell: '...p.../..pvp../.pvpvp./pvpvpvp/.ppppp.',
  umbrella: '...r.../..ryr../.ryryr./ryryryr/...w.../...w.../..ww...',
  icePop: '.ttt./ttctt/ttttt/ttttt/.ttt./..d../..d..',
  surfer: '..y...../...r..../..rrr.../...r..../.rrrrrr./cccccccc',
  turtle: '...gg..../..glgg.g./.glllggg./gglgggg../.g...g...',
  rocket: '...r.../..rwr../..wcw../..www../.rwwr../.r.a.r./...y...',
  robot: '..c.c../.ccccc./ccwcwcc/ccccccc/..cvc../.ccccc./..c.c..',
  alien: '..g.g../.ggggg./ggngngg/.ggggg./.g...g.',
  planet: '....vv.../...vppv../c.vppvv.c/.ccvvccc./...vv....',
  jewel: '..ccc../.cwcwc./ccccccc/.cbcbc./..cbc../...c...',
  saucer: '...c.../..cbc../.ccccc./vvvvvvv/.vyvyv.',
  comet: '....c.../..ccw.../bbcccw../.bbcc...'
};

// Each scene has an original silhouette, motion, and a short explanation for the picker.
const presetCatalog = {
  'Winter': [
    ['Snowman Shuffle', 'A scarf-wearing snowman does a little two-step.', 'snow', ['snowman', 'sway']],
    ['Mittens on the Line', 'Bright mittens bob in the winter breeze.', 'stars', ['mitten', 'parade']],
    ['Penguin Waddle', 'Three penguins alternate their feet as they waddle on the ice.', 'ice', ['penguin', 'waddle', 7], ['penguin', 'waddle', 19, 4], ['penguin', 'waddle', 31, 8]],
    ['Cabin Cocoa', 'A mug of cocoa steams beside a warm cabin.', 'snow', ['cabin', 'still', 10], ['mug', 'bob', 28]],
    ['Midnight Skaters', 'Two skates glide in opposite directions.', 'ice', ['skate', 'slide', 10], ['skate', 'slide', 28, 8]],
    ['Snow Globe', 'Snow falls around an evergreen inside a globe.', 'globe', ['pine', 'still']],
    ['Sled Dash', 'A little sled zips past a snowy hill.', 'hill', ['sled', 'travel']],
    ['Northern Peaks', 'An aurora ripples over a line of mountains.', 'aurora', ['mountain', 'still', 8], ['mountain', 'still', 24]],
    ['Snowflake Ballet', 'Three crystalline flakes drift and curtsy.', 'snow', ['flake', 'parade']],
    ['Cocoa Club', 'Three mugs bounce like friends clinking cups.', 'stars', ['mug', 'parade']]
  ],
  'Halloween': [
    ['Grinning Pumpkins', 'Pumpkins nod as autumn embers drift past.', 'embers', ['pumpkin', 'parade']],
    ['Friendly Ghost', 'A shy ghost floats out from behind the house.', 'stars', ['house', 'still', 9], ['ghost', 'slide', 27]],
    ['Bat Ballerinas', 'A trio of bats dips under a crescent moon.', 'stars', ['moon', 'still', 32], ['bat', 'parade']],
    ['Black Cat Moonwalk', 'A black cat slides under a golden moon.', 'stars', ['moon', 'still', 30], ['cat', 'travel']],
    ['Candy Lane', 'Wrapped sweets march from door to door.', 'embers', ['candy', 'parade']],
    ["Witches' Warning", 'BOO! scrolls past drifting purple embers with a ghost close behind.', 'witches'],
    ['Broom Flight', 'A tiny broom swoops through a purple sky.', 'stars', ['broom', 'travel'], ['moon', 'still', 31]],
    ['Haunted Windows', 'A ghost bounces between two glowing houses.', 'embers', ['house', 'still', 6], ['house', 'still', 31], ['ghost', 'sway']],
    ['Spider Yo-Yo', 'A little purple spider climbs its silk thread.', 'stars', ['spider', 'hang']],
    ['Trick-or-Treat Swap', 'A ghost and pumpkin trade candy in the middle.', 'confetti', ['ghost', 'slide', 10], ['pumpkin', 'slide', 28, 8], ['candy', 'bob']]
  ],
  'Diwali': [
    ['Diyas at Dusk', 'Rows of clay lamps waver gently in the evening.', 'embers', ['diya', 'lamps']],
    ['Rangoli Bloom', 'A geometric doorstep pattern opens in rings.', 'rangoli'],
    ['Lotus Lights', 'Lotus petals sway between two steady lamps.', 'stars', ['lotus', 'sway'], ['diya', 'still', 8], ['diya', 'still', 30]],
    ['Marigold Garlands', 'Orange and gold garlands sway across the doorway.', 'stars', ['garland', 'parade']],
    ['Sweet Box', 'Little golden sweets hop in a festive row.', 'confetti', ['sweet', 'parade']],
    ['Welcome Lights', 'Two glowing diyas frame a welcoming doorway.', 'embers', ['doorway', 'still'], ['diya', 'flicker', 7], ['diya', 'flicker', 31]],
    ['Festival Bells', 'Three golden bells swing with little sparks.', 'embers', ['bell', 'parade']],
    ['Rangoli Lantern Walk', 'A rangoli turns softly under two warm lanterns.', 'rangoli', ['lantern', 'sway', 5], ['lantern', 'sway', 34, 8]],
    ['Sparklers in the Sky', 'Gold trails curl outward over clay lamps.', 'fireworks', ['diya', 'low', 7], ['diya', 'low', 32]],
    ['Lamp and Lotus', 'A central lamp glows while lotus flowers sway.', 'embers', ['diya', 'flicker'], ['lotus', 'sway', 6], ['lotus', 'sway', 33, 8]]
  ],
  'Hanukkah': [
    ['Eight Nights', 'Eight candles light in order beside the raised shamash.', 'hanukkiah'],
    ['Dreidel Spin', 'Three dreidels turn and wobble on their tips.', 'stars', ['dreidel', 'spin', 7], ['dreidel', 'spin', 19, 4], ['dreidel', 'spin', 31, 9]],
    ['Gelt Toss', 'Chocolate coins rise and fall in golden arcs.', 'stars', ['gelt', 'parade']],
    ['Latke Flip', 'Golden potato pancakes make a little pan flip.', 'embers', ['latke', 'spin', 13], ['latke', 'spin', 26, 5]],
    ["Gelt Rush", 'Gold coins roll across the net and flip from face to edge.', 'geltRush'],
    ['Candle in the Window', 'Two frosty windows frame a glowing candle.', 'snow', ['window', 'still', 7], ['candle', 'flicker'], ['window', 'still', 31]],
    ['Sing Together', 'Musical notes drift beside the lit hanukkiah.', 'hanukkiah', ['music', 'bob', 3], ['music', 'bob', 36, 7]],
    ["Spin, Dreidel!", 'SPIN scrolls across the net ahead of a turning dreidel.', 'spin'],
    ['Hanukkah Gifts', 'Ribboned boxes bob against winter stars.', 'snow', ['gift', 'parade']],
    ["Light the Menorah", 'The shamash lights the eight candles one night at a time.', 'eightNights']
  ],
  'Christmas': [
    ['Sleigh Ride', 'A bright red sleigh and reindeer glide across the snow.', 'snow', ['sleigh', 'travel', 0], ['deer', 'travel', 10]],
    ['Tree Topper', 'A golden star twinkles above a decorated tree.', 'snow', ['tree', 'low'], ['spark', 'twinkle']],
    ['Stocking Swing', 'Three red stockings sway on the mantel.', 'embers', ['sock', 'parade']],
    ["Run, Gingerbread!", 'A cookie with icing and candy buttons runs from one edge to the other.', 'gingerRun'],
    ['Candy Cane Lane', 'Peppermint canes bounce in a striped parade.', 'snow', ['cane', 'parade']],
    ['Reindeer Recess', 'Two reindeer skip toward and away from each other.', 'ice', ['deer', 'slide', 10], ['deer', 'slide', 28, 8]],
    ['Presents Under the Tree', 'A pair of gifts wiggles beside a decorated tree.', 'stars', ['tree', 'still'], ['gift', 'sway', 7], ['gift', 'sway', 31, 8]],
    ['Yuletide Bells', 'Golden bells rock from side to side in falling snow.', 'snow', ['bell', 'sway', 10], ['bell', 'sway', 28, 8]],
    ["Cocoa Steam", 'Curling steam rises from a striped mug as HOT COCOA scrolls by.', 'cocoa'],
    ['Christmas Village', 'Three cottages glow as snow drifts by.', 'snow', ['cabin', 'flicker', 7], ['cabin', 'flicker', 19, 3], ['cabin', 'flicker', 31, 8]]
  ],
  'Lunar New Year': [
    ['Lantern Walk', 'Red lanterns bob like a neighborhood parade.', 'stars', ['lantern', 'parade']],
    ['Lucky Envelopes', 'Red envelopes slide toward the center.', 'embers', ['envelope', 'slide', 10], ['envelope', 'slide', 29, 8]],
    ['Dragon Dance', 'A dragon leads a rippling golden tail.', 'dragon', ['dragon', 'travel']],
    ['Lion and Drum', 'A lion bounces to the beat of a festival drum.', 'embers', ['lion', 'bob', 12], ['drum', 'bob', 28, 4]],
    ['Mandarin Wishes', 'Mandarin oranges hop in a line.', 'stars', ['orange', 'parade']],
    ['Dumpling Reunion', 'Dumplings settle together in a warm row.', 'steam', ['dumpling', 'parade']],
    ['Fish for Good Fortune', 'Two bright fish swim through gently rippling water.', 'water', ['fish', 'slide', 10], ['fish', 'slide', 28, 8]],
    ['Spring Blossoms', 'Blossoms drift under red lanterns.', 'petals', ['lantern', 'still', 7], ['blossom', 'sway'], ['lantern', 'still', 31]],
    ['Lantern and Moon', 'Two lanterns sway below a golden crescent.', 'stars', ['moon', 'high'], ['lantern', 'sway', 8], ['lantern', 'sway', 30, 8]],
    ['Festive Sky', 'Gentle fireworks bloom above red envelopes.', 'fireworks', ['envelope', 'low', 9], ['envelope', 'low', 29]]
  ],
  'Birthdays & Parties': [
    ['Make a Wish', 'A birthday cake sparkles as its candles gently flicker.', 'stars', ['cake', 'flicker']],
    ['Balloon Bounce', 'Balloons float up in a staggered trio.', 'confetti', ['balloon', 'parade']],
    ['Surprise Boxes', 'Three gift lids pop open with a different surprise inside.', 'confetti', ['gift', 'surprise', 7], ['gift', 'surprise', 19, 4], ['gift', 'surprise', 31, 8]],
    ['Party Hat Parade', 'Three party hats take turns dancing.', 'stars', ['hat', 'parade']],
    ['Cupcake Choir', 'Cupcakes bounce in a frosting-colored line.', 'confetti', ['cupcake', 'parade']],
    ["Confetti Countdown", 'Count down from 3 to 1, then watch a burst of color fan out.', 'countdown'],
    ["Birthday Wish Parade", 'MAKE A WISH scrolls by with a candlelit cake at the end.', 'wish'],
    ['Hooray Hearts', 'Big pink hearts float up between tiny stars.', 'stars', ['heart', 'parade']],
    ['Golden Milestone', 'A gold star rises above two little gifts.', 'fireworks', ['star', 'bob'], ['gift', 'low', 7], ['gift', 'low', 32]],
    ['Dance Break', 'A music note bounces between two party hats.', 'confetti', ['music', 'bob'], ['hat', 'sway', 6], ['hat', 'sway', 33, 8]]
  ],
  'Spring & Gardens': [
    ['Flower Power', 'Three garden flowers sway in the breeze.', 'grass', ['flower', 'parade']],
    ['Bee Line', 'A bee zigzags from blossom to blossom.', 'grass', ['flower', 'low', 6], ['flower', 'low', 33], ['bee', 'travel']],
    ['Frog Chorus', 'Three little frogs hop at the pond edge.', 'water', ['frog', 'parade']],
    ['Bunny Hop', 'A rabbit hops through falling petals.', 'petals', ['bunny', 'travel']],
    ['Butterfly Trail', 'A butterfly flutters past a flower.', 'grass', ['flower', 'low', 10], ['butterfly', 'travel']],
    ['Snail Mail', 'A very small snail makes very steady progress.', 'grass', ['snail', 'crawl']],
    ['Kite Weather', 'Kites lean in the wind beside a cloud.', 'stars', ['kite', 'sway', 8], ['cloud', 'high'], ['kite', 'sway', 31, 8]],
    ['Puddle Jump', 'Yellow rain boots jump above little raindrops.', 'rain', ['boot', 'bob', 10], ['boot', 'bob', 28, 6]],
    ['First Birdsong', 'A bird bobs while musical notes drift toward it.', 'grass', ['bird', 'bob', 13], ['music', 'slide', 27]],
    ['Rainbow After Rain', 'A rainbow unfolds above two small clouds.', 'rainbow', ['cloud', 'low', 5], ['cloud', 'low', 34]]
  ],
  'Ocean & Summer': [
    ['Whale Hello', 'A little whale swims past with a spray of bubbles.', 'bubbles', ['whale', 'travel']],
    ['Crab Side-Step', 'Three crabs shuffle sideways along the beach.', 'sand', ['crab', 'slide', 7], ['crab', 'slide', 19], ['crab', 'slide', 31]],
    ['Octopus Wave', 'A pink octopus raises one arm to say hello.', 'bubbles', ['octopus', 'wave']],
    ['Sailboat Regatta', 'Two sailboats rock on rolling waves.', 'water', ['boat', 'sway', 9], ['boat', 'sway', 29, 8]],
    ['Seashell Shuffle', 'Striped shells sit under gently moving waves.', 'water', ['shell', 'parade']],
    ['Beach Umbrella', 'A striped umbrella sways beside a crab.', 'sand', ['umbrella', 'sway', 12], ['crab', 'slide', 28]],
    ["Surf's Up", 'SURF\'S UP scrolls over rolling waves with a surfer following behind.', 'surf'],
    ['Surf’s Up', 'A tiny surfer rides a rolling wave across the net.', 'water', ['surfer', 'travel']],
    ['Turtle Crossing', 'A turtle paddles steadily past rising bubbles.', 'bubbles', ['turtle', 'crawl']],
    ['Fish School', 'A whole school swims past in a neat stagger.', 'water', ['fish', 'parade']]
  ],
  'Retro Arcade': [
    ['Moon Mail', 'A little delivery rocket passes a ringed planet.', 'stars', ['planet', 'still', 31], ['rocket', 'travel']],
    ['Robot Reunion', 'Three friendly robots dance in staggered time.', 'stars', ['robot', 'parade']],
    ['Hello, Alien', 'A little alien waves from under a hovering saucer.', 'stars', ['alien', 'low'], ['saucer', 'sway', 30]],
    ['Planet Hop', 'A comet glides past two ringed planets.', 'stars', ['planet', 'still', 8], ['planet', 'still', 31], ['comet', 'travel']],
    ['Gem Collector', 'Three jewels shimmer and bounce in a row.', 'stars', ['jewel', 'parade']],
    ['Paddle Rally', 'A bright pixel ricochets between two moving paddles.', 'rally'],
    ['Block Builder', 'Colored blocks drop into a playful mosaic.', 'blocks'],
    ['Saucer Skip', 'A tiny saucer swoops between lines of stars.', 'stars', ['saucer', 'travel']],
    ['Comet Postcard', 'Two comets pass each other in the night.', 'stars', ['comet', 'slide', 10], ['comet', 'slide', 28, 8]],
    ["Extra Life", 'An arcade heart fills from bottom to top, then flashes 1UP.', 'life']
  ]
};

const presetFrameCount = 18;
const presetFps = 6;

function buildPresetFrames(scene, width = 40) {
  if (Object.hasOwn(extendedPresets, scene[2])) return buildExtendedPreset(scene[2], width);
  const [, , backdrop, ...sprites] = scene;
  return Array.from({ length: presetFrameCount }, (_, frame) => {
    const pixels = Array(40 * 12).fill(0);
    const wave = phase => Math.sin((frame + phase) * Math.PI * 2 / presetFrameCount);
    const put = (x, y, key) => {
      if (x >= 0 && x < 40 && y >= 0 && y < 12 && presetColors[key]) {
        pixels[y * 40 + x] = presetColors[key];
      }
    };
    function sprite(name, motion, center = 19, phase = 0) {
      if (motion === 'parade' || motion === 'lamps') {
        [7, 19, 31].forEach((x, i) => sprite(name, motion === 'lamps' ? 'flicker' : 'bob', x, i * 4));
        return;
      }
      const rows = presetSprites[name].split('/');
      let xShift = 0;
      let yShift = 0;
      if (motion === 'bob' || motion === 'travel') yShift = Math.round(wave(phase) * 2);
      if (motion === 'hang') yShift = Math.round(wave(phase) * 3);
      if (motion === 'sway') xShift = Math.round(wave(phase) * 2);
      if (motion === 'waddle') xShift = Math.round(wave(phase) * 3);
      if (motion === 'slide') xShift = Math.round(wave(phase) * 4);
      if (motion === 'travel' || motion === 'crawl') {
        const progress = (frame < 9 ? frame : 18 - frame) / 9;
        xShift = Math.round((motion === 'crawl' ? 8 : 23) * progress);
        center = 7 + (center === 19 ? 0 : center);
        if (name === 'dragon') {
          for (let i = 3; i < 14; i++) {
            const tailY = 5 + Math.round(wave(i) * 2);
            put(center + xShift - i, tailY, i % 3 === 0 ? 'y' : 'r');
            if (i < 12) put(center + xShift - i, tailY + 1, 'o');
          }
        }
      }
      if (motion === 'low') yShift = 3;
      if (motion === 'high') yShift = -3;
      const top = Math.max(0, Math.min(12 - rows.length, Math.round((12 - rows.length) / 2) + yShift));
      if (motion === 'hang') {
        for (let y = 0; y <= top; y++) put(center, y, 's');
      }
      const thin = motion === 'spin' && Math.abs(wave(phase)) > 0.55;
      const open = motion === 'surprise' && wave(phase) > 0.4;
      rows.forEach((row, y) => {
        const drawn = thin ? [...row].filter((_, x) => x % 2 === 0) : [...row];
        if (motion === 'spin' && wave(phase) < 0) drawn.reverse();
        drawn.forEach((key, x) => {
          if (motion === 'waddle' && y === rows.length - 1 && key === 'a' && ((x < 3) === (wave(phase * 2 + frame) > 0))) return;
          const ink = motion === 'flicker' && key === 'y' && wave(phase + y) < 0 ? 'a' : key;
          const rowY = motion === 'twinkle' ? y + 1 : top + y - (open && y < 3 ? 2 : 0);
          put(center + xShift + x - Math.floor(drawn.length / 2), rowY, motion === 'twinkle' && wave(phase) < 0 ? 'a' : ink);
        });
      });
      if (open) put(center, top + 2, center === 19 ? 'c' : center === 7 ? 'p' : 'y');
      if (motion === 'wave') {
        put(center + 4, top + 4, 'p');
        put(center + 5, top + 4 + Math.round(wave(phase) * 2), 'p');
        put(center + 5, top + 4, 'p');
      }
    }

    // These patterns move over the whole 40-column net without changing the artwork's palette.
    if (['snow', 'rain', 'petals', 'embers', 'bubbles', 'steam', 'confetti', 'stars'].includes(backdrop)) {
      const ambient = { snow: 's', rain: 'b', petals: 'p', embers: 'o', bubbles: 'c', steam: 's', confetti: 'y', stars: 'n' };
      const count = backdrop === 'stars' || backdrop === 'embers' ? 8 : backdrop === 'snow' ? 11 : 15;
      for (let i = 0; i < count; i++) {
        const speed = backdrop === 'stars' ? 0 : frame;
        const x = ((i * 19 + Math.floor(speed / 3) * (1 + i % 2)) % 40);
        const y = (i * 7 + (backdrop === 'stars' ? Math.floor(i / 3) : 0) + (backdrop === 'bubbles' || backdrop === 'steam' ? 24 - speed : speed)) % 12;
        const key = backdrop === 'confetti' ? 'ptyc'[i % 4] : ambient[backdrop];
        put(x, y, backdrop === 'stars' && wave(i) > 0.65 ? 's' : key);
      }
    }
    if (['water', 'grass', 'ice', 'sand', 'hill', 'aurora'].includes(backdrop)) {
      for (let x = 0; x < 40; x++) {
        if (backdrop === 'aurora') {
          put(x, 2 + Math.round(wave(x / 2)), x % 3 === 0 ? 'l' : 't');
        } else {
          const height = backdrop === 'hill' || backdrop === 'water' ? 10 + Math.round(wave(x / 2)) : 11;
          const ground = { water: 'c', grass: 'g', ice: 's', sand: 'a', hill: 'w' };
          put(x, height, ground[backdrop]);
          if (backdrop === 'water' && x % 3 === 0) put(x, height + 1, 'b');
        }
      }
    }
    if (backdrop === 'globe') {
      for (let x = -8; x <= 8; x++) {
        const edge = Math.round(Math.sqrt(1 - (x / 8) ** 2) * 5);
        put(19 + x, 5 - edge, 'c');
        put(19 + x, 5 + edge, 'c');
      }
      for (let i = 0; i < 6; i++) put(14 + i * 2, 2 + (frame + i * 3) % 7, 's');
    }
    if (backdrop === 'rangoli') {
      for (let ring = 1; ring <= 5; ring++) {
        for (let i = -ring; i <= ring; i++) {
          const width = 2 * (ring - Math.abs(i));
          const key = 'ypctoa'[(ring + Math.floor(frame / 3)) % 6];
          put(19 - width, 5 + i, key);
          put(19 + width, 5 + i, key);
        }
      }
    }
    if (backdrop === 'hanukkiah') {
      for (let i = 0; i < 9; i++) {
        const x = 7 + i * 3;
        const top = i === 4 ? 3 : 5;
        for (let y = top; y <= 8; y++) put(x, y, 'c');
        if (i === 4 || frame >= 1 + Math.round(1.35 * (i > 4 ? 8 - i : 7 - i))) {
          put(x, top - 1, 'y');
          if (wave(i) > 0) put(x, top - 2, 'a');
        }
      }
      for (let x = 7; x <= 31; x++) put(x, 9, 'b');
      for (let x = 15; x <= 23; x++) put(x, 10, 'c');
    }
    if (backdrop === 'fireworks') {
      for (let burst = 0; burst < 3; burst++) {
        const radius = 1 + ((frame + burst * 4) % 9) / 3;
        for (let ray = 0; ray < 8; ray++) {
          const angle = ray * Math.PI / 4;
          const x = 8 + burst * 11 + Math.round(radius * 2 * Math.cos(angle));
          const y = 4 + Math.round(radius * Math.sin(angle));
          put(x, y, 'ayp'[burst]);
        }
      }
    }
    if (backdrop === 'rainbow') {
      const reveal = 3 + Math.round(9 * (1 + wave(-4)) / 2);
      for (let band = 0; band < 5; band++) {
        for (let x = -12 + band; x <= 12 - band; x++) {
          const span = 12 - band;
          const y = 10 - Math.round((7 - band) * Math.sqrt(1 - (x / span) ** 2));
          if (Math.abs(x) <= reveal) put(19 + x, y, 'roygc'[band]);
        }
      }
    }
    if (backdrop === 'rally') {
      for (let y = 3; y < 8; y++) {
        put(4, y + Math.round(wave(0) * 2), 'c');
        put(35, y + Math.round(wave(8) * 2), 'p');
      }
      const x = 5 + Math.round((frame < 9 ? frame : 18 - frame) * 29 / 9);
      put(x, 5 + Math.round(wave(0) * 3), 'y');
      put(19, 0, 's');
      put(19, 11, 's');
    }
    if (backdrop === 'blocks') {
      const fall = frame % 9;
      for (let i = 0; i < 6; i++) {
        for (let x = 0; x < 4; x++) {
          for (let y = 0; y < 2; y++) {
            put(6 + i * 5 + x, 10 - (i % 3) * 2 + y, 'rvctoy'[i]);
          }
        }
      }
      for (let x = 0; x < 4; x++) {
        for (let y = 0; y < 2; y++) put((frame < 9 ? 11 : 26) + x, fall + y, frame < 9 ? 'y' : 'p');
      }
    }
    sprites.forEach(spec => sprite(...spec));
    return pixels;
  });
}

// Use local calendar months. The holiday windows cover dates that shift each year.
const presetMonths = {
  Winter: [12, 1, 2],
  Halloween: [10],
  Diwali: [10, 11],
  Hanukkah: [11, 12],
  Christmas: [12],
  'Lunar New Year': [1, 2],
  'Spring & Gardens': [3, 4, 5],
  'Ocean & Summer': [6, 7, 8, 9]
};

function chooseStarterPreset(month, random = Math.random) {
  const seasonal = [];
  const other = [];
  for (const [category, scenes] of Object.entries(presetCatalog)) {
    const pool = presetMonths[category]?.includes(month) ? seasonal : other;
    pool.push(...scenes.filter(scene => !Object.hasOwn(extendedPresets, scene[2])));
  }
  const pool = seasonal.length && (!other.length || random() < .8) ? seasonal : other;
  return pool[Math.floor(random() * pool.length)];
}


const extendedPresets = {
  witches: { message: 'BOO!', color: 'o', follower: 'ghost', draw({ frame, width, put }) {
    for (let i = 0; i < 7; i++) put((width + (i * 7 - frame) % width) % width, i % 2 ? 10 : 0, 'v');
  } },
  geltRush: { count: width => width + 9, draw({ frame, width, sprite, put }) {
    for (let i = 0; i < 3; i++) {
      const x = (frame + Math.floor(i * (width + 9) / 3)) % (width + 9) - 5;
      const y = 2 + i * 2;
      if (x % 6 < 3) sprite('gelt', x, y);
      else for (let row = 0; row < 5; row++) put(x + 2, y + row, row % 2 ? 'a' : 'y');
    }
  } },
  spin: { message: 'SPIN', color: 's', follower: 'dreidel', drawFollower({ x, frame, sprite, stamp }) {
    if (frame % 8 < 4) sprite('dreidel', x, 2);
    else stamp('.c./.c./ccc/cbc/cwc/.c./.c.', x + 1, 2);
  }, draw({ frame, width, put }) {
    const x = (frame * 2) % (width + 8) - 4;
    put(x, 10, 'y');
    put(x - 3, 11, 'a');
    put(x - 6, 10, 'y');
  } },
  eightNights: { count: 64, draw({ frame, width, put }) {
    const spacing = Math.floor(width / 10);
    const center = Math.floor(width / 2);
    for (let i = -4; i <= 4; i++) {
      const x = center + i * spacing;
      const top = i === 0 ? 3 : 5;
      for (let y = top; y <= 9; y++) put(x, y, 'b');
      const night = i > 0 ? 5 - i : 4 - i;
      if (i === 0 || frame >= night * 5) {
        put(x, top - 1, 'o');
        put(x, top - 2, (frame + i) % 5 ? 'y' : 'w');
      }
    }
    for (let x = center - 4 * spacing; x <= center + 4 * spacing; x++) put(x, 9, 'b');
    for (let x = center - 2; x <= center + 2; x++) put(x, 11, 'a');
    put(center, 10, 'a');
  } },
  gingerRun: { count: 54, draw({ frame, width, stamp, put }) {
    const x = Math.floor(frame * (width + 9) / 51) - 8;
    if (x >= width) return;
    const stride = Math.floor(frame / 3) % 2;
    stamp('..ddd../.dwdwd./.ddddd./..dwd../ddddddd/.ddrdd./..ddd../.dd.dd.', x, 2);
    put(x + (stride ? 0 : 1), 10, 'd');
    put(x + (stride ? 5 : 6), 10, 'd');
    put(x + (stride ? 0 : 1), 11, 'w');
    put(x + (stride ? 5 : 6), 11, 'w');
  } },
  cocoa: { message: 'HOT COCOA', color: 'w', follower: 'mug', drawFollower({ x, frame, stamp, put }) {
    stamp('rrrrr../rwwwryy/rwwwr.y/rrrrry./.rrr...', x, 5);
    for (let i = 0; i < 4; i++) {
      const phase = (frame + i * 3) % 12;
      put(x + 1 + i % 2 + Math.round(Math.sin(phase * Math.PI / 6)), 4 - Math.floor(phase / 3), 's');
    }
  }, draw({ frame, width, put }) {
    for (let i = 0; i < 5; i++) {
      const x = (width + (i * 9 + frame) % width) % width;
      put(x, 10 + (frame + i) % 2, i % 2 ? 'd' : 'a');
      put(x + 1, 0, 's');
    }
  } },
  countdown: { count: 52, draw({ frame, width, put, word }) {
    if (frame < 30) {
      word(String(3 - Math.floor(frame / 10)), Math.floor(width / 2) - 2, 'y');
      return;
    }
    const distance = frame - 30;
    for (let i = 0; i < 21; i++) {
      const x = Math.floor(width / 2) + Math.round((i - 10) * distance / 9);
      const y = 5 + Math.round((i % 7 - 3) * distance / 5);
      put(x, y, 'ptycv'[i % 5]);
    }
  } },
  wish: { message: 'MAKE A WISH', color: 'p', follower: 'cake', draw({ frame, width, put }) {
    for (let x = 0; x < width; x++) {
      if ((x + frame) % 4 === 0) put(x, 10, 'c');
      if ((x + frame) % 4 === 2) put(x, 0, 'y');
    }
  } },
  surf: { message: "SURF'S UP", color: 'y', follower: 'surfer', draw({ frame, width, put }) {
    for (let x = 0; x < width; x++) {
      const crest = 10 + Math.round(Math.sin((x + frame) * Math.PI / 5));
      put(x, crest, 'c');
      if (crest < 11) put(x, crest + 1, 'b');
    }
  } },
  life: { count: 48, draw({ frame, width, put, word }) {
    if (frame >= 30) {
      const center = Math.floor((width - 15) / 2);
      word('1UP', Math.min(center, frame - 42 + center), frame < 44 ? 'l' : 'w');
      return;
    }
    const x = Math.floor((width - 7) / 2);
    const rows = presetSprites.heart.split('/');
    rows.forEach((row, y) => Array.from(row).forEach((key, column) => {
      if (key !== '.') put(x + column, 3 + y, y < 6 - Math.floor(frame / 4) ? 'n' : 'r');
    }));
  } }
};

function buildExtendedPreset(name, width) {
  const scene = extendedPresets[name];
  const message = scene.message && buildScrollMessage(scene.message);
  const count = typeof scene.count === 'function' ? scene.count(width) : scene.count ?? width + message.width + 15;
  return Array.from({ length: count }, (_, frame) => {
    const pixels = Array(width * 12).fill(0);
    const put = (x, y, color) => {
      if (x >= 0 && x < width && y >= 0 && y < 12 && presetColors[color]) {
        pixels[y * width + x] = presetColors[color];
      }
    };
    const stamp = (rows, left, top) => rows.split('/').forEach((row, y) => {
      Array.from(row).forEach((color, x) => put(left + x, top + y, color));
    });
    const sprite = (id, x, y) => stamp(presetSprites[id], x, y);
    const drawText = (text, left, color) => {
      for (const [x, y] of text.pixels) put(left + x, y - 1, color);
    };
    const word = (text, x, color) => drawText(buildScrollMessage(text), x, color);
    scene.draw({ frame, width, put, stamp, sprite, word });
    if (message) {
      const left = width - 1 - frame;
      drawText(message, left, scene.color);
      const x = left + message.width + 3;
      if (scene.drawFollower) scene.drawFollower({ x, frame, put, stamp, sprite });
      else sprite(scene.follower, x, 2);
    }
    return pixels;
  });
}

'use strict';

// New stories appear first in each gallery. The original catalogs remain
// intact for saved selections and the short seasonal starter animation.
const storyReels = {
  Winter: [
    ['Powder Pogo', 'penguin', 'A penguin bounces through a flurry of icy blue pixels.'],
    ['Mitten Mail', 'mitten', 'snowman', 'Follow a lost mitten over the drifts. A snowman hops for joy when it arrives.'],
    ['Ice Magic', 'flake', 'star', 'penguin', 'A snowflake spins up. It turns into a gold star. A penguin dances beside its discovery.']
  ],
  Halloween: [
    ['Boo-gie Night', 'ghost', 'A little ghost floats through a swirl of pumpkin-orange sparks.'],
    ['Midnight Snack', 'candy', 'cat', 'A striped sweet sails through the night. A black cat pounces to catch it.'],
    ['Spell of Smiles', 'potion', 'pumpkin', 'bat', 'A potion trembles. Out pops a grinning pumpkin. A bat swoops in to celebrate.']
  ],
  Diwali: [
    ['Golden Glow', 'diya', 'A diya glows as tiny marigold sparks dance around its flame.'],
    ['Petal Post', 'lotus', 'diya', 'A lotus glides along a trail of light. A golden lamp rises to greet it.'],
    ['Festival Surprise', 'sweet', 'lotus', 'diya', 'A festival sweet twirls. It blooms into a pink lotus. A diya joins the flower in golden light.']
  ],
  Hanukkah: [
    ['Spin Cycle', 'dreidel', 'A blue dreidel takes a playful tumble through a ring of gold.'],
    ['Follow the Gelt', 'gelt', 'dreidel', 'A gold coin skips along a blue trail. A dreidel jumps to meet it.'],
    ['A Sweet Win', 'dreidel', 'doughnut', 'candle', 'The dreidel spins. A jelly doughnut appears as the prize. A candle bobs beside the treat.']
  ],
  Christmas: [
    ['Jingle Jump', 'bell', 'A golden bell springs up and scatters tiny red pixels.'],
    ['Cookie Express', 'cookie', 'mug', 'A gingerbread runner bounds through the snow. A warm mug of cocoa bounces in welcome.'],
    ['Unwrap the Night', 'gift', 'tree', 'deer', 'A present wiggles. A Christmas tree springs out. A reindeer leaps into the twinkling scene.']
  ],
  'Lunar New Year': [
    ['Lucky Light', 'lantern', 'A red lantern floats on a current of golden sparks.'],
    ['Special Delivery', 'envelope', 'dragon', 'A lucky envelope rides the breeze. A little dragon dances up to receive it.'],
    ['Citrus Wishes', 'orange', 'fish', 'lantern', 'A mandarin turns in the air. A lucky fish takes its place. A red lantern floats in for the finale.']
  ],
  'Birthdays & Parties': [
    ['Frosting Frenzy', 'cupcake', 'A cupcake hops to an imaginary beat beneath a shower of confetti.'],
    ['Party Guest', 'balloon', 'cake', 'A balloon drifts across the party. A birthday cake jumps up beneath it.'],
    ['Box of Love', 'gift', 'heart', 'cake', 'A gift shakes with excitement. A pink heart pops out. A cake joins the celebration.']
  ],
  'Spring & Gardens': [
    ['Petal Pirouette', 'flower', 'A flower turns cartwheels in a cloud of yellow pollen.'],
    ['Pollen Patrol', 'bee', 'flower', 'Follow a busy bee over the garden. A pink blossom springs up to greet it.'],
    ['Garden Wish', 'blossom', 'butterfly', 'frog', 'A blossom shivers. Its petals become butterfly wings. A frog hops into the shower of color.']
  ],
  'Ocean & Summer': [
    ['Bubble Bounce', 'crab', 'A red crab hops through a spray of turquoise bubbles.'],
    ['Catch the Current', 'fish', 'whale', 'A tiny fish streaks through the bubbles. A whale breaches beside it.'],
    ['Treasure Tide', 'shell', 'jewel', 'turtle', 'A pink shell rocks. A blue jewel flashes into view. A turtle swims in to claim the treasure.']
  ],
  'Retro Arcade': [
    ['Orbit 8', 'rocket', 'A tiny rocket rolls through a halo of neon stars.'],
    ['Power Pickup', 'jewel', 'robot', 'Chase a glowing gem across the playfield. A robot jumps for the power-up.'],
    ['Bonus Round', 'planet', 'heart', 'alien', 'A planet spins. It transforms into an extra life. A green alien jumps in with a victory dance.']
  ],
  'Curtain Lights': [
    ['Firefly Waltz', 'butterfly', 'A butterfly floats between trails of falling pixels.'],
    ['Moon Mission', 'rocket', 'moon', 'Follow a rocket through the star field. The moon bounces into view.'],
    ['Night Garden', 'star', 'flower', 'bunny', 'A gold star quivers. It blossoms into a flower. A bunny hops over to admire it.']
  ]
};

const reelStyles = ['Bounce', 'Float', 'Glow', 'Roll'];
const reelAccents = ['c','o','a','y','r','a','p','y','t','v','c'];

function storyGallery(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([group, classics]) => {
    const theme = Object.keys(storyReels).indexOf(group);
    const style = [0,1,2,3,0,1,0,3,0,3,1][theme];
    const stories = storyReels[group].map((row, index) => {
      const technique = [reelStyles[style], 'Parallax chase', 'Transformation + camera reveal'][index];
      const description = [index + 1 + '-part', technique, (index + 1) * 5 + ' seconds', row.at(-1)].join(' · ');
      return [row[0], description, 'story', { cast:row.slice(1,-1), style, accent:reelAccents[theme], theme }];
    });
    return [group, [...stories, ...classics]];
  }));
}

function buildStoryReel({ cast, style, accent, theme }, width, height) {
  const parts = cast.length;
  const scale = Math.max(1, Math.floor(Math.min(width / 20, height / 11)));
  const cx = (width - 1) / 2, cy = (height - 1) / 2;
  const tau = 2 * Math.PI;
  const ease = x => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
  const sprites = cast.map(key => presetSprites[key].split('/'));

  return Array.from({length:parts * 30}, (_, f) => {
    const pixels = Array(width * height).fill(0);
    const phase = f / (parts * 30);
    function dot(x, y, color) {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && x < width && y >= 0 && y < height) pixels[y * width + x] = presetColors[color];
    }
    // Inverse sample the sprite to keep diagonal turns solid at low resolution.
    function draw(id, x, y, angle = 0, size = 1) {
      const rows = sprites[id], w = rows[0].length, h = rows.length;
      const radius = Math.ceil(Math.hypot(w,h) * size * scale / 2);
      const cos = Math.cos(angle) / (scale * size), sin = Math.sin(angle) / (scale * size);
      x = Math.round(x - (w * scale - 1) / 2) + (w * scale - 1) / 2;
      y = Math.round(y - (h * scale - 1) / 2) + (h * scale - 1) / 2;
      for (let j = Math.floor(y) - radius; j <= y + radius; j++) {
        for (let i = Math.floor(x) - radius; i <= x + radius; i++) {
          const u = Math.floor((i-x)*cos + (j-y)*sin + w/2);
          const v = Math.floor((j-y)*cos - (i-x)*sin + h/2);
          const color = rows[v]?.[u];
          if (color && color !== '.') dot(i,j,color);
        }
      }
    }
    const pan = ease((f-14)/18) - ease((f-46)/14);
    const reveal = ease((f-49)/14) - ease((f-75)/12);
    const scroll = parts === 2 ? pan : parts === 3 ? reveal : 0;
    for (let i = 0; i < Math.ceil(width*height/43); i++) {
      const depth = i % 2 ? 1 : 2;
      const x = (width * 2 + i*17 + theme*3 - scroll*width*depth/2) % width;
      const y = (i*7 + phase*height*depth + theme) % height;
      dot(x, y % height > height - .5 ? 0 : y, depth === 1 ? 'n' : accent);
    }
    const bob = Math.sin(phase * tau * parts);
    const hop = (t, n) => Math.sin(Math.PI * Math.min(1, Math.max(0,t/n))) ** 2;
    if (parts === 1) {
      const x = cx + Math.sin(phase*tau) * width * (style === 2 ? 0 : .17);
      const y = cy + (style === 0 ? 1 - 3*Math.abs(bob) : style === 2 ? 0 : 1.5*bob) * scale;
      for (let i=0; i<6; i++) {
        const a = tau * (i/6 + phase);
        dot(x + Math.cos(a)*7*scale, y + Math.sin(a)*5*scale, i%2 ? 'w' : accent);
      }
      draw(0,x,y,style === 3 ? phase*tau : 0);
    } else if (parts === 2) {
      const jump = hop(f-31,14);
      const x = cx - pan * width * .23;
      draw(0,x,cy + scale * (bob - 1.5*jump));
      for (let i=1;i<=3;i++) dot(x-(4+i)*scale,cy+scale*Math.sin((f-i)*tau/30),accent);
      draw(1,cx + width*(.8 - .57*pan),cy + scale*(1 - 3*jump));
    } else {
      const turn = ease((f-8)/20);
      const change = ease((f-25)/10) - ease((f-83)/7);
      const x = cx - reveal * width * .23;
      if (change < .5) draw(0,x,cy,turn*tau + .18*bob,1-change);
      else draw(1,x,cy,0,change);
      if (f >= 28 && f < 49 || f >= 60 && f < 77) {
        const radius = 1 + ((f < 49 ? f-28 : f-60) % 12);
        for (let i=0;i<8;i++) dot(x+Math.cos(i*tau/8)*radius*scale,cy+Math.sin(i*tau/8)*radius*scale,i%2?'w':accent);
      }
      draw(2,cx+width*(.85-.62*reveal),cy+scale*(1-3*hop(f-61,12)));
    }
    return pixels;
  });
}
