// Test data and independent literal-frame oracles. Never call the compact renderer.
export const palette = { A: '#FFFFFF', B: '#F13B2A', C: '#77CCFF', D: '#FFB34D' };
const sled = ['.BBB', 'BBBB'];
const walk = ['.AA.', '.AA.', 'AAAA', 'A..A'];
const stride = ['.AA.', '.AA.', 'AAAA', '.AA.'];
const fox = ['D.D.', 'DDDD', '.DD.', 'D..D'];
const snowman = ['.AA.', 'AAAA', '.AA.', 'AAAA'];
const wave = ['.AAA', 'AAAA', '.AA.', 'AAAA'];
const hill = ['..C..', '.CCC.', 'CCCCC'];
const make = (frameCount, sprites, tracks, extra = {}) => ({ version: 2, palette, frameCount, background: [], sprites, tracks, ...extra });
const lerp = (a, b, n, d) => Math.floor(a + (b - a) * n / d + 0.5);
function literal(width, height, count, drawFrame) {
  return { palette, background: [], frames: Array.from({length: count}, (_, i) => {
    const pixels = Array.from({length: height}, () => Array(width).fill('.'));
    const paint = (rows, x, y, wrapX = false) => rows.forEach((row, sy) => [...row].forEach((letter, sx) => {
      const dx = wrapX ? ((x + sx) % width + width) % width : x + sx, dy = y + sy;
      if (letter !== '.' && dx >= 0 && dx < width && dy >= 0 && dy < height) pixels[dy][dx] = letter;
    }));
    drawFrame(i + 1, paint);
    return pixels.flatMap((row, y) => row.some(x => x !== '.') ? [[0, y, row.join('')]] : []);
  }) };
}
export const cases = [
  {
    name: 'sled',
    art: make(20, {sled, snow: ['A']}, [
      {from:1,to:20,keys:[[1,-4,8,'sled'],[20,40,8,'sled']],interpolation:'linear'},
      {from:1,to:20,keys:[[1,30,-1,'snow'],[20,30,11,'snow']],interpolation:'linear',wrap:'y'}], {background:[[0,11,'A'.repeat(40)]]}),
    expected(w,h) { return literal(w,h,20,(f,paint)=> {paint(['A'.repeat(40)],0,11);paint(sled,lerp(-4,40,f-1,19),8);paint(['A'],30,((lerp(-1,11,f-1,19)%h)+h)%h);}); }
  },
  {
    name: 'walking',
    art: make(20, {walk,stride}, [{from:1,to:20,keys:[[1,0,5,'walk'],[3,0,5,'stride']],period:4,group:'travel'}],
      {groups:{travel:{keys:[[1,-4,0],[20,40,0]],interpolation:'linear'}}}),
    expected(w,h) { return literal(w,h,20,(f,paint)=>paint((f-1)%4<2?walk:stride,lerp(-4,40,f-1,19),5)); }
  },
  {
    name: 'logo-subject',
    art: make(24,{walk,stride},[{from:1,to:24,keys:[[1,-4,5,'walk'],[12,15,5,'stride'],[24,40,5,'walk']],interpolation:'linear'}],
      {background:[[2,1,'AAA.AAA'],[2,2,'A...A.A'],[2,3,'AA..AAA']]}),
    expected(w,h) { return literal(w,h,24,(f,paint)=>{paint(['AAA.AAA','A...A.A','AA..AAA'],2,1);paint(f<12?walk:f<24?stride:walk,f<=12?lerp(-4,15,f-1,11):lerp(15,40,f-12,12),5);}); }
  },
  {
    name: 'snowman-fox-cut',
    art: make(90,{snowman,wave,fox},[
      {from:1,to:90,keys:[[1,8,6,'snowman'],[46,8,6,'wave']]},
      {from:46,to:90,keys:[[46,40,7,'fox'],[67,14,7,'fox'],[90,-4,7,'fox']],interpolation:'linear'}]),
    expected(w,h) {return literal(w,h,90,(f,paint)=>{paint(f<=45?snowman:wave,8,6);if(f>=46)paint(fox,f<=67?lerp(40,14,f-46,21):lerp(14,-4,f-67,23),7);});}
  },
  {
    name: 'camera-pan',
    art: make(120,{hill,fox},[
      {from:1,to:120,keys:[[1,0,2,'hill']],wrap:'x'},
      {from:1,to:120,keys:[[1,20,2,'hill']],wrap:'x'},
      {from:1,to:120,keys:[[1,10,7,'fox']],wrap:'x',group:'near'}],
      {camera:{keys:[[1,0,0],[60,40,0],[61,40,0],[120,0,0]],interpolation:'linear'},
       groups:{near:{keys:[[1,0,0],[60,-40,0],[61,-40,0],[120,0,0]],interpolation:'linear'}}}),
    expected(w,h) {return literal(w,h,120,(f,paint)=>{const camera=f<=60?lerp(0,40,f-1,59):lerp(40,0,f-61,59);const near=f<=60?lerp(0,-40,f-1,59):lerp(-40,0,f-61,59);paint(hill,-camera,2,true);paint(hill,20-camera,2,true);paint(fox,10+near-camera,7,true);});}
  }
];
