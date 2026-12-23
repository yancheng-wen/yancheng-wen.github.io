(() => {
  const section = document.getElementById('interfaces');
  const notes = [...section.querySelectorAll('.lab-entry')];
  const topics = [...section.querySelectorAll('.note-topic')].map(heading => {
    const entries = [];
    for (let el = heading.nextElementSibling; el?.matches('.lab-entry'); el = el.nextElementSibling) {
      entries.push(el);
    }
    return { heading, entries };
  });
  const size = 5;
  const total = Math.ceil(notes.length / size);
  if (total <= 1) return;

  const en = document.documentElement.lang === 'en';
  const nav = document.createElement('nav');
  nav.className = 'note-pages';
  nav.setAttribute('aria-label', en ? 'Interface notes pages' : '接口笔记分页');

  function button(text, label, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    el.title = label;
    el.setAttribute('aria-label', label);
    el.addEventListener('click', action);
    nav.append(el);
    return el;
  }

  let page = 1;
  const prev = button('←', en ? 'Previous page' : '上一页', () => show(page - 1));
  const numbers = Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    return button(n, en ? 'Page ' + n : '第 ' + n + ' 页', () => show(n));
  });
  const next = button('→', en ? 'Next page' : '下一页', () => show(page + 1));
  section.append(nav);

  function show(n, scroll = true) {
    if (scroll && n === page) return;
    page = Math.min(total, Math.max(1, n));
    notes.forEach((note, i) => {
      note.hidden = Math.floor(i / size) !== page - 1;
    });
    topics.forEach(({ heading, entries }) => {
      heading.hidden = entries.every(entry => entry.hidden);
    });
    numbers.forEach((el, i) => {
      if (i + 1 === page) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    prev.disabled = page === 1;
    next.disabled = page === total;
    if (scroll) {
      history.replaceState({ ...history.state, notePage: page }, '');
      section.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  // The detail page's return link starts a new navigation to #interfaces.
  const from = location.hash === '#interfaces'
    ? notes.findIndex(note => note.href === document.referrer) : -1;
  show(history.state?.notePage || Math.floor(from / size) + 1 || 1, false);
})();
