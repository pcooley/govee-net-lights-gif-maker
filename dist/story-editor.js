'use strict';

const storyEditor = (() => {
  const root = document.getElementById('story');
  const get = id => document.getElementById(id);
  const fields = Object.fromEntries(Array.from(root.querySelectorAll('[data-story]'), node => [node.dataset.story, node]));
  const read = () => ({ version: 1, ...Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])) });
  const defaults = read();
  function restore(data) {
    for (const [key, field] of Object.entries(fields)) {
      delete field.dataset.previous;
      const value = data?.version === 1 ? data[key] : null;
      field.value = typeof value === 'string' && value.length <= 280 ? value : defaults[key];
      if ((!field.value && defaults[key]) || !field.validity.valid ||
          (key === 'explicit' && !['0','1'].includes(value))) field.value = defaults[key];
    }
    root.querySelectorAll('details').forEach(panel => panel.open = false);
    update();
  }

  function update(focus = false) {
    const d = read();
    const options = { parts: +d.parts, seconds: +d.seconds, priority: d.priority,
      count: +d.count, rate: 6, transitions: [d.move1, d.move3], loop: d.loop,
      custom: d.timing === 'Custom', times: Array.from({length: 6}, (_, i) => +d['time' + i]) };
    const plan = storyPlan(options);
    let overridden = d.priority !== 'auto';
    const auto = storyPlan({ ...options, custom: false });
    const names = [[], ['Single scene'], ['Setup','Reaction'], ['Beginning','Event','Payoff']][options.parts];
    overridden ||= options.custom || d.loop !== 'Auto' || options.transitions.slice(0, options.parts - 1).some(x => x !== 'Auto');
    for (let i = 0; i < 6; i++) {
      const box = get('slot' + i);
      box.hidden = i !== 5 && i >= options.parts * 2 - 1;
      if (box.hidden) continue;
      if (!(i % 2)) get('beat' + i).textContent = names[i / 2];
      const input = fields['time' + i];
      const beat = auto.segments?.find(item => item.slot === i);
      const instant = beat && !beat.count && !(options.custom && beat.label === 'Cut' && d['move' + i] !== 'Cut');
      if (instant && input.value > 0) input.dataset.previous = input.value;
      if (instant) input.value = 0;
      else if (beat && (!options.custom || input.value === '0' && i % 2 && input.disabled)) {
        input.value = options.custom && input.dataset.previous || beat.count / auto.rate;
      }
      input.disabled = Boolean(instant) || !options.custom;
    }
    if (!plan.error) {
      get('beat-preview').textContent = plan.segments.map(item => {
        item.text = d['text' + item.slot]?.trim();
        overridden ||= Boolean(item.text);
        return item.label + ' · ' + Number((item.count / plan.rate).toFixed(3)) + ' s ' + (item.text || '');
      }).join('\n') + '\nTotal ' + Number(plan.duration.toFixed(3)) + ' s';
    } else get('beat-preview').textContent = plan.error;
    if (!plan.error && d.priority !== 'frames') fields.count.value = plan.total;
    get('story-status').textContent = plan.error || Number(plan.duration.toFixed(3)) + ' seconds' +
      (overridden ? ' · Custom settings applied' : '');
    if (focus && plan.error) {
      const timing = options.custom && !auto.error;
      get('advanced').open = get(timing ? 'beats' : 'technical').open = true;
      (timing ? fields.time0 : fields.count).focus();
    }
    return plan;
  }

  function change(key) {
    if (key === 'parts' && fields.explicit.value === '0') fields.seconds.value = fields.parts.value * 5;
    if (key === 'seconds') {
      fields.explicit.value = '1';
      fields.priority.value = 'auto';
    }
    if (key === 'count') fields.priority.value = 'frames';
    update();
    save();
  }
  root.addEventListener('input', event => change(event.target.dataset.story));
  get('arrange').onclick = () => {
    fields.timing.value = 'Automatic';
    change('timing');
  };
  get('story-reset').onclick = () => {
    const d = read();
    restore({ text0: d.text0, text2: d.text2, text4: d.text4, version: 1, parts: d.parts, seconds: d.seconds, explicit: d.explicit });
    save();
    get('advanced').querySelector('summary').focus();
  };
  return { read, restore, update };
})();
