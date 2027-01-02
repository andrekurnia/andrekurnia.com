/* Theme switch. The page itself works without JavaScript. */
(() => {
  const root = document.documentElement;
  const btn = document.getElementById('themeTog');
  if (!btn) return;
  const stored = () => { try { return localStorage.getItem('ak-theme'); } catch (e) { return null; } };
  const apply = (theme) => {
    root.dataset.theme = theme;
    btn.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  };
  apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
  btn.hidden = false;
  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ak-theme', next); } catch (e) {}
    apply(next);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'dark' : 'light');
  });
})();
