/* Hexo adaptation of Luka Homepage. All content remains visible without JavaScript. */
(() => {
  const runtime = document.getElementById('siteRuntime');
  if (runtime) {
    const started = Date.parse(runtime.dataset.start);
    const updateRuntime = () => {
      if (!Number.isFinite(started)) return;
      let seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
      const days = Math.floor(seconds / 86400);
      seconds %= 86400;
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const remainder = seconds % 60;
      const pad = value => String(value).padStart(2, '0');
      runtime.textContent = document.documentElement.lang === 'en'
        ? `Online for ${days} days · ${pad(hours)}h ${pad(minutes)}m ${pad(remainder)}s`
        : `本站已运行 ${days} 天 ${pad(hours)} 小时 ${pad(minutes)} 分 ${pad(remainder)} 秒`;
    };
    updateRuntime();
    setInterval(updateRuntime, 1000);
    document.addEventListener('luka:language', updateRuntime);
  }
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
  const flip = document.getElementById('avatarFlip');
  const portrait = document.getElementById('avatarFlipper');
  const updatePortrait = () => {
    const childhood = portrait.classList.contains('flipped');
    const en = document.documentElement.lang === 'en';
    flip.setAttribute('aria-pressed', String(childhood));
    flip.setAttribute('aria-label', childhood ? (en ? 'Show current portrait' : '切换到现在的照片') : (en ? 'Show childhood photo' : '切换到童年照片'));
    portrait.querySelector('.portrait-front').setAttribute('aria-hidden', String(childhood));
    portrait.querySelector('.portrait-back').setAttribute('aria-hidden', String(!childhood));
  };
  flip?.addEventListener('click', () => { portrait.classList.toggle('flipped'); updatePortrait(); });
  document.addEventListener('luka:language', updatePortrait);
  const sections = [...document.querySelectorAll('main > .section[id]')];
  const sectionLinks = [...document.querySelectorAll('.side-nav a')].filter(anchor => {
    const url = new URL(anchor.href, location.href);
    return sections.some(section => '#'+section.id === url.hash);
  });
  if (sections.length && sectionLinks.length) {
    let scheduled = false;
    const syncSection = () => {
      scheduled = false;
      let active = sections[0];
      for (const section of sections) if (section.getBoundingClientRect().top <= 150) active = section;
      sectionLinks.forEach(anchor => {
        const selected = new URL(anchor.href,location.href).hash === '#'+active.id;
        anchor.classList.toggle('active',selected);
        if(selected) anchor.setAttribute('aria-current','location'); else anchor.removeAttribute('aria-current');
      });
    };
    const schedule = () => { if(!scheduled){ scheduled=true; requestAnimationFrame(syncSection); } };
    window.addEventListener('scroll',schedule,{passive:true});
    document.addEventListener('luka:language',schedule);
    schedule();
  }
  // PDFs are the sole links that opt into a new tab, including links from Markdown.
  const applyLinkPolicy = anchor => {
    const href = anchor.getAttribute('href') || '';
    if (!href.startsWith('#') && /\.pdf(?:[?#]|$)/i.test(href)) {
      anchor.target = '_blank'; anchor.rel = 'noopener';
    } else anchor.removeAttribute('target');
  };
  document.querySelectorAll('a[href]').forEach(applyLinkPolicy);
  document.querySelectorAll('.friend-avatar img').forEach(img => {
    const showMonogram = () => { img.hidden = true; };
    img.addEventListener('error', showMonogram);
    if (img.complete && img.naturalWidth === 0) showMonogram();
  });
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href]');
    if (anchor) applyLinkPolicy(anchor);
  }, true);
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
