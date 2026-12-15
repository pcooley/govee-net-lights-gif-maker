const aiTutorial = (() => {
  const get = id => document.getElementById(id);
  // This key belongs to the browser, independently of project, model, and release.
  const storageKey = 'netlight-studio.ai-tutorial';
  const steps = {
    describe: {
      target: 'art-prompt', before: 'art-prompt',
      title: 'Describe what you want to see',
      tip: 'Write a short idea, like “a red balloon floats upward.” You can also select Use example to fill this in.',
      next: 'copy', nextLabel: 'Next: Copy the prompt'
    },
    copy: {
      target: 'copy-animation',
      title: 'Copy the AI prompt',
      tip: 'Choose a story format and duration or keep the suggestions. Select Copy AI prompt. Netlight Studio adds the instructions your AI needs to make an animation.'
    },
    chat: {
      target: 'tutorial-chat-links',
      title: 'Send the prompt to your AI chat',
      tip: 'Open one of the chat tools below in a new tab. Paste the prompt into the chat and send it. Open the animation link if provided, or copy the JSON and come back here. If the prompt did not copy automatically, copy the selected text first.',
      next: 'paste', nextLabel: 'I copied the response'
    },
    paste: {
      target: 'art-data',
      title: 'Paste and check the response',
      tip: 'Paste the full AI reply in the box below, then select Check response. If it needs fixing, send the fix instructions to the same chat and try again.'
    },
    apply: {
      target: 'import-actions',
      title: 'Add the animation to your project',
      tip: 'Keep existing frames adds the new animation after your current frames. Choose Remove existing frames only when you want the new animation to replace them.'
    },
    export: {
      target: 'export', before: 'title', placement: 'below',
      title: 'Save the GIF',
      tip: 'Select Export GIF at the top of the page. In Govee Home, open your lights, choose DIY, and import the downloaded GIF.'
    }
  };

  const bubble = get('ai-tutorial');
  const next = get('ai-tutorial-next');
  let stage = readStage();
  let active = false;
  let highlighted = null;

  function readStage() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (Object.hasOwn(steps, saved) || saved === 'skipped' || saved === 'complete') return saved;
    } catch (_) {
      // The tutorial can still run for this visit.
    }
    return 'describe';
  }

  function setStage(value) {
    stage = value;
    try {
      localStorage.setItem(storageKey, value);
    } catch (_) {
      // Keep the current state in memory when storage is unavailable.
    }
  }

  function visibleStage() {
    if (!Object.hasOwn(steps, stage)) return null;
    if (!get(steps[stage].target).closest('[hidden]')) return stage;
    return stage === 'apply' && !get('art-data').closest('[hidden]') ? 'paste' : 'copy';
  }

  function render({ scroll = false, focus = false } = {}) {
    if (highlighted) {
      highlighted.classList.remove('ai-tutorial-target');
      const descriptions = (highlighted.getAttribute('aria-describedby') || '').split(/\s+/)
        .filter(id => id && id !== 'ai-tutorial-tip');
      if (descriptions.length) highlighted.setAttribute('aria-describedby', descriptions.join(' '));
      else highlighted.removeAttribute('aria-describedby');
      highlighted = null;
    }

    const current = active && visibleStage();
    const step = current && steps[current];
    bubble.hidden = !step;
    if (!step) return;

    const target = get(step.target);
    get(step.before || step.target).before(bubble);
    bubble.dataset.placement = step.placement || 'above';
    get('ai-tutorial-step').textContent = 'AI tutorial · Step ' + (Object.keys(steps).indexOf(current) + 1) + ' of ' + Object.keys(steps).length;
    get('ai-tutorial-title').textContent = step.title;
    get('ai-tutorial-tip').textContent = step.tip;
    next.hidden = !step.next;
    next.textContent = step.nextLabel || '';

    target.classList.add('ai-tutorial-target');
    const description = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', [description, 'ai-tutorial-tip'].filter(Boolean).join(' '));
    highlighted = target;

    if (scroll) bubble.scrollIntoView({ block: 'nearest' });
    if (focus) bubble.focus({ preventScroll: true });
  }

  function advance(value, options) {
    if (!active || !Object.hasOwn(steps, stage)) return;
    setStage(value);
    render(options);
  }

  next.addEventListener('click', () => advance(steps[visibleStage()].next, { scroll: true, focus: true }));
  get('ai-tutorial-skip').addEventListener('click', () => {
    const target = highlighted;
    setStage('skipped');
    render();
    if (target.matches('button, textarea')) target.focus({ preventScroll: true });
    else get('prompt-mode').focus({ preventScroll: true });
  });
  get('restart-ai-tutorial').addEventListener('click', event => {
    event.preventDefault();
    setStage('describe');
    if (!active) get('prompt-mode').click();
    render({ scroll: true, focus: true });
  });

  return {
    setActive(value) {
      active = value;
      render();
    },
    restoreWorkflow() {
      // Validation is transient. A saved reply can be checked again on return.
      if (stage === 'apply') setStage('paste');
      if (stage === 'chat' && get('art-prompt').value.trim()) get('run-prompt-step').hidden = false;
      else if (stage === 'chat') setStage('copy');
      if (stage === 'chat' || stage === 'paste') get('import-prompt-step').hidden = false;
    },
    responseChanged() {
      if (stage === 'chat' || stage === 'apply') advance('paste');
    },
    advance,
    complete() {
      if (!active || stage !== 'export') return;
      setStage('complete');
      render();
    }
  };
})();
