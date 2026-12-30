// The chef's counter is an enhancement: the same stories are native details without JS.
(() => {
  'use strict';
  const doc = document.documentElement;
  const counter = document.querySelector('[data-count]');
  const game = document.querySelector('ramen-rush');
  const toggle = document.querySelector('.motion');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  function motion(on) {
    doc.dataset.motion = on ? 'on' : 'off';
    toggle.setAttribute('aria-pressed', String(on));
    toggle.title = on ? 'Pause motion' : 'Enable motion';
    toggle.setAttribute('aria-label', toggle.title);
    game.toggleAttribute('quiet', !on);
  }
  motion(!media.matches);
  toggle.hidden = false;
  toggle.addEventListener('click', () => motion(doc.dataset.motion !== 'on'));
  media.addEventListener?.('change', e => motion(!e.matches));

  const reaction = document.querySelector('.reaction');
  const reactions = {
    calm: 'Ready for the rush?',
    hot: 'That one’s hot! Let it cool.',
    won: 'Every bowl served. Nice shift!',
    lost: 'One order back? Try Undo.'
  };
  function watchThePots() {
    const heat = game.dataset.temperature;
    if (!reactions[heat] || heat === reaction.dataset.heat) return;
    reaction.dataset.heat = heat;
    reaction.querySelector('span').textContent = reactions[heat];
    reaction.hidden = false;
  }
  new MutationObserver(watchThePots).observe(game, {attributes:true, attributeFilter:['data-temperature']});
  watchThePots();

  const dialog = document.querySelector('#story');
  if (!dialog.showModal) return;
  const entries = [...document.querySelectorAll('#work .project')];
  const read = new Set();
  const notes = dialog.querySelector('[data-notes]');
  const title = dialog.querySelector('#project-title');
  const exit = dialog.querySelector('.x');
  const next = dialog.querySelector('[data-next]');
  const bonus = dialog.querySelector('.bonus');
  const guide = document.querySelector('[data-chef]');
  let current = 0;
  let opener;

  function present(idx, from) {
    current = idx;
    dialog.dataset.number = String(idx);
    const entry = entries[idx];
    title.textContent = entry.querySelector('h3').textContent;
    dialog.querySelector('[data-story-index]').textContent = `Order ${idx+1} / ${entries.length}`;
    notes.replaceChildren(entry.querySelector('.story-copy').cloneNode(true));
    read.add(idx);
    bonus.hidden = read.size < entries.length;
    entry.dataset.read = 'true';
    counter.hidden = false;
    counter.textContent = `${read.size} of ${entries.length} stories opened`;
    dialog.querySelector('[data-progress]').textContent = `Up next: ${entries[(idx+1)%entries.length].querySelector('h3').textContent}`;
    if (from) {
      opener = from;
      dialog.showModal();
      doc.classList.add('reading');
    } else {
      title.focus({preventScroll:true});
    }
    dialog.querySelector('.story-words').scrollTop = 0;
    dialog.scrollTop = 0;
  }
  title.tabIndex = -1;
  function onOpen(el, number) {
    el.setAttribute('aria-haspopup','dialog');
    el.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      present(number(),el);
    });
  }
  onOpen(guide, () => {
    const unread = entries.findIndex((_,i) => !read.has(i));
    return unread < 0 ? (current + 1) % entries.length : unread;
  });
  entries.forEach((entry,idx) => onOpen(entry.querySelector('summary'),()=>idx));
  next.addEventListener('click', () => present((current + 1) % entries.length));
  exit.addEventListener('click', () => dialog.close());
  bonus.querySelector('a').addEventListener('click', () => {
    opener = null;
    dialog.close();
    doc.classList.remove('reading');
  });
  dialog.addEventListener('click', e => {
    if(e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if(e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    doc.classList.remove('reading');
    if(opener) opener.focus({preventScroll:true});
  });
})();
