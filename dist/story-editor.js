'use strict';

const storyEditor = (() => {
  const root = document.getElementById('story');
  const get = id => document.getElementById(id);
  const fields = Object.fromEntries(Array.from(root.querySelectorAll('[data-story]'), node => [node.dataset.story, node]));
  const read = () => ({ version: 1, ...Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])) });
  const defaults = read();
  function restore(data) {
    for (const [key, field] of Object.entries(fields)) {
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
      count: +d.count, rate: 6, transitions: ['Auto','Auto'], loop: 'Auto' };
    const plan = storyPlan(options);
    let overridden = d.priority !== 'auto';
    if (!plan.error && d.priority !== 'frames') fields.count.value = plan.total;
    get('story-status').textContent = plan.error || Number(plan.duration.toFixed(3)) + ' seconds' +
      (overridden ? ' · Custom settings applied' : '');
    if (focus && plan.error) {
      get('advanced').open = get('technical').open = true;
      fields.count.focus();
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
  get('story-reset').onclick = () => {
    const d = read();
    restore({ version: 1, parts: d.parts, seconds: d.seconds, explicit: d.explicit });
    save();
    get('advanced').querySelector('summary').focus();
  };
  return { read, restore, update };
})();
