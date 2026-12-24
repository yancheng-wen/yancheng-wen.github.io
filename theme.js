(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#071422' : '#f4faff';
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === theme));
  }
  function restore() {
    let saved;
    try { saved = localStorage.getItem('wen-theme'); } catch {}
    apply(saved === 'light' || saved === 'dark' ? saved : system.matches ? 'dark' : 'light');
  }
  restore();
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', e => { if (e.key === 'wen-theme') restore(); });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.header-inner').insertAdjacentHTML('beforeend', `<div class="modes" role="group" aria-label="网站主题">
        <button data-mode="light"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>浅色</button>
        <button data-mode="dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg>深色</button>
      </div>`);
    for (const button of document.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.mode === document.documentElement.dataset.theme);
      button.onclick = () => {
        apply(button.dataset.mode);
        try { localStorage.setItem('wen-theme', button.dataset.mode); } catch {}
      };
    }
  });
})();
/* Language entry */
(() => {
  if (document.currentScript.hasAttribute('data-local-only')) return;
  const script = document.createElement('script');
  script.src = new URL('en/lang.js', document.currentScript.src).href;
  document.head.append(script);
})();
