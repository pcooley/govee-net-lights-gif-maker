'use strict';

const storyRates = [2, 4, 6, 8, 10, 12, 15, 20];

function storyPlan(options) {
  const { parts, seconds, priority, custom, times, transitions, loop } = options;
  const rate = priority === 'auto' ? (seconds > 20 ? 4 : 6) : options.rate;
  const total = priority === 'frames' ? options.count : Math.round(seconds * rate);
  if (![1, 2, 3].includes(parts) || !storyRates.includes(rate) ||
      !Number.isFinite(seconds) || seconds <= 0) return { error: 'Choose a valid format, duration and speed.' };
  if (!Number.isInteger(total) || total < Math.max(parts, 2) || total > 120) {
    const slower = storyRates.filter(value => value * seconds <= 120).pop();
    return { error: priority === 'duration' && total > 120 && slower
      ? 'This needs ' + total + ' frames. Choose ' + slower + ' FPS or shorten to ' + (120 / rate) + ' seconds.'
      : 'Choose ' + Math.max(parts, 2) + '–120 whole frames.' };
  }
  const segments = [];
  const scenes = [];
  const moves = [];
  for (let i = 0; i < parts; i++) {
    const scene = { slot: i * 2, label: 'Scene ' + (i + 1) };
    scenes.push(scene);
    segments.push(scene);
    const last = i === parts - 1;
    const choice = last ? loop : transitions[i];
    const label = choice === 'Auto' ? (last ? (parts === 1 ? 'Seamless' : 'Return pan') :
      (parts === 2 ? 'Pan' : 'Director’s choice')) : choice;
    const move = { slot: last ? 5 : i * 2 + 1, label, count: 0 };
    if (!['Cut', 'Match cut', 'Continuous', 'Seamless', 'Continuous journey'].includes(label)) moves.push(move);
    segments.push(move);
  }

  const timed = segments.filter(item => scenes.includes(item) || moves.includes(item));
  if (custom && loop === 'Reverse') return { error: 'Use automatic timing for reverse playback.' };
  if (custom) {
    const weights = timed.map(item => times[item.slot]);
    if (weights.some(t => !Number.isFinite(t) || t <= 0)) return { error: 'Give each timed beat a positive duration.' };
    const sum = weights.reduce((a, b) => a + b, 0);
    const difference = total / rate - sum;
    if (Math.abs(difference) * rate > 0.5000001) {
      return { error: (difference > 0 ? 'Add ' : 'Remove ') + Math.abs(difference).toFixed(2) + ' seconds or auto-arrange timing.' };
    }
    const quotas = weights.map(weight => weight / sum * total);
    const counts = quotas.map(Math.floor);
    const remaining = total - counts.reduce((a, b) => a + b, 0);
    const ranked = quotas.map((value, i) => ({ i, fraction: value - counts[i] }))
      .sort((a, b) => b.fraction - a.fraction);
    for (const item of ranked.slice(0, remaining)) counts[item.i]++;
    if (counts.includes(0)) return { error: 'A beat is too short. Add time or use a cut.' };
    timed.forEach((item, i) => { item.count = counts[i]; });
  } else {
    function divide(items, budget) {
      items.forEach((item, i) => {
        item.count = Math.floor(budget / items.length) + Number(i < budget % items.length);
      });
    }
    const reverse = loop === 'Reverse';
    const reserve = reverse ? Math.floor((total - 1) / 2) : 0;
    const forward = total - reserve;
    if (reverse && (forward < parts || !reserve)) return { error: 'Allow more frames for reverse playback.' };
    const transitionsOnly = reverse ? moves.slice(0, -1) : moves;
    const budget = transitionsOnly.length ? Math.min(forward - parts, Math.max(transitionsOnly.length, Math.round(forward * .2))) : 0;
    divide(scenes, forward - budget);
    divide(transitionsOnly, budget);
    if (reverse) segments.at(-1).count = reserve;
    for (const move of moves) if (!move.count) move.label = 'Cut';
  }
  let first = 1;
  for (const item of segments) {
    if (!item.count) continue;
    item.first = first;
    first += item.count;
    item.last = first - 1;
  }
  if (first !== total + 1) throw Error('Incomplete storyboard');
  return { segments, rate, total, duration: total / rate };
}
