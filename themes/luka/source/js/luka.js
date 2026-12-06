/* Hexo adaptation of Luka Homepage. All content remains visible without JavaScript. */
(() => {
  const toggle = document.getElementById('themeToggle');
  const isDark = () => document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const updateToggle = () => {
    const en = document.documentElement.lang === 'en';
    toggle.textContent = isDark() ? '☀' : '◐';
    toggle.setAttribute('aria-label', isDark() ? (en ? 'Switch to light mode' : '切换浅色模式') : (en ? 'Switch to dark mode' : '切换深色模式'));
    toggle.setAttribute('aria-pressed', String(isDark()));
  };
  updateToggle();
  document.addEventListener('luka:language',updateToggle);
  toggle.addEventListener('click', () => {
    const theme = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('luka-theme', theme); } catch (e) {}
    updateToggle();
  });
  const search = document.getElementById('note-search');
  search?.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    document.querySelectorAll('.post-row').forEach(row => {
      row.hidden = !(row.dataset.search + ' ' + row.textContent.toLowerCase()).includes(query);
      if (!row.hidden) visible++;
    });
    document.getElementById('search-empty').hidden = visible !== 0;
  });
  window.lukaCharts = () => {
    document.querySelectorAll('.chartjs-container').forEach(figure => {
      try {
        const config = JSON.parse(figure.querySelector('.chartjs-src').textContent);
        new Chart(figure.querySelector('canvas'), config);
      } catch (error) {
        figure.querySelector('.chartjs-src').hidden = false;
        console.error('Unable to render chart', error);
      }
    });
  };
})();
