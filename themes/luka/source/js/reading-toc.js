(() => {
  const nav = document.querySelector('.reading-toc');
  if (!nav) return;
  const toc = document.querySelector('.article-toc .toc');
  if (!toc) return;

  const rail = nav.querySelector('.reading-toc-rail');
  const toggle = nav.querySelector('.reading-toc-toggle');
  const panel = nav.querySelector('.reading-toc-panel');
  const preview = nav.querySelector('.reading-toc-preview');
  const previewTitle = preview.querySelector('strong');
  const previewBody = preview.querySelector('p');
  const targets = 'h1,h2,h3,h4,h5,h6';
  panel.append(toc.cloneNode(true));

  const entries = [...panel.querySelectorAll('.toc-link')].flatMap(link => {
    const fragment = link.hash.slice(1);
    let id = fragment;
    try { id = decodeURIComponent(fragment); } catch (error) { /* Keep literal fragments. */ }
    const heading = document.getElementById(id);
    if (!heading) return [];
    const title = link.textContent.trim();
    const marker = document.createElement('a');
    marker.href = link.getAttribute('href');
    marker.setAttribute('aria-label', title);
    return [{ heading, title, marker, link }];
  });
  if (!entries.length) return;

  const firstLevel = Math.min(...entries.map(({ heading }) => Number(heading.tagName[1])));
  const markers = entries.map(({ marker }) => marker);
  let activeIndex = -1;
  let tabIndex = -1;
  let frame = 0;

  const setTabStop = index => {
    if (tabIndex === index || index < 0) return;
    if (tabIndex >= 0) markers[tabIndex].tabIndex = -1;
    markers[index].tabIndex = 0;
    tabIndex = index;
  };

  const paragraphPreview = heading => {
    const level = Number(heading.tagName[1]);
    let sibling = heading.nextElementSibling;
    while (sibling) {
      if (sibling.matches(targets) && Number(sibling.tagName[1]) <= level) break;
      if (sibling.matches('p')) {
        const paragraph = sibling.cloneNode(true);
        paragraph.querySelectorAll('.katex').forEach(math => {
          const text = math.querySelector('semantics > :first-child')?.textContent || math.querySelector('.katex-html')?.textContent;
          math.replaceWith(document.createTextNode(text || '…'));
        });
        const copy = paragraph.textContent.replace(/\s+/g, ' ').trim();
        if (copy) return copy;
      }
      sibling = sibling.nextElementSibling;
    }
    return '';
  };

  const showPreview = entry => {
    if (!panel.hidden) return;
    previewTitle.textContent = entry.title;
    previewBody.textContent = paragraphPreview(entry.heading);
    previewBody.hidden = !previewBody.textContent;
    preview.hidden = false;
    const navTop = nav.getBoundingClientRect().top;
    const markerTop = entry.marker.getBoundingClientRect().top;
    const maxTop = window.innerHeight - navTop - preview.offsetHeight - 12;
    preview.style.top = `${Math.max(0, Math.min(markerTop - navTop, maxTop))}px`;
  };

  const hidePreview = () => { preview.hidden = true; };
  for (const [index, entry] of entries.entries()) {
    entry.marker.tabIndex = -1;
    entry.marker.style.setProperty('--reading-marker-width', `${Math.max(5, 13 - 3 * (Number(entry.heading.tagName[1]) - firstLevel))}px`);
    entry.marker.addEventListener('pointerenter', () => showPreview(entry));
    entry.marker.addEventListener('focus', () => {
      setTabStop(index);
      showPreview(entry);
    });
  }
  rail.append(...markers);
  nav.hidden = false;

  const setPanel = open => {
    hidePreview();
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    const current = open && panel.querySelector('[aria-current]');
    if (current) panel.scrollTop += current.getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
  };
  toggle.addEventListener('click', () => setPanel(panel.hidden));
  panel.addEventListener('click', event => {
    if (event.target.closest('a[href]')) setPanel(false);
  });
  document.addEventListener('click', event => {
    if (!panel.hidden && !nav.contains(event.target)) setPanel(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (panel.hidden && preview.hidden)) return;
    if (!panel.hidden) toggle.focus();
    setPanel(false);
  });

  nav.addEventListener('pointerleave', hidePreview);
  rail.addEventListener('focusout', event => {
    if (rail.contains(event.relatedTarget)) return;
    hidePreview();
    setTabStop(activeIndex);
  });
  rail.addEventListener('keydown', event => {
    const index = markers.indexOf(event.target);
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: markers.length - 1 }[event.key];
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    markers[Math.max(0, Math.min(next, markers.length - 1))].focus();
  });

  const syncHeading = () => {
    frame = 0;
    const show = window.scrollY > 48;
    if (show !== nav.classList.contains('is-visible')) {
      nav.classList.toggle('is-visible', show);
      nav.inert = !show;
      if (!show) setPanel(false);
    }
    let nextIndex = 0;
    for (const [index, { heading }] of entries.entries()) {
      if (heading.getBoundingClientRect().top > 120) break;
      nextIndex = index;
    }
    if (nextIndex === activeIndex) return;
    const previous = entries[activeIndex];
    previous?.marker.removeAttribute('aria-current');
    previous?.link.removeAttribute('aria-current');
    activeIndex = nextIndex;
    const { marker, link } = entries[activeIndex];
    marker.setAttribute('aria-current', 'location');
    link.setAttribute('aria-current', 'location');
    if (rail.contains(document.activeElement)) return;
    setTabStop(activeIndex);
    if (rail.matches(':hover') || !rail.clientHeight) return;
    const track = rail.getBoundingClientRect();
    const row = marker.getBoundingClientRect();
    if (row.top < track.top) rail.scrollTop += row.top - track.top;
    else if (row.bottom > track.bottom) rail.scrollTop += row.bottom - track.bottom;
  };

  const schedule = () => { if (!frame) frame = requestAnimationFrame(syncHeading); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { hidePreview(); schedule(); });
  new ResizeObserver(schedule).observe(document.getElementById('note-body'));
  schedule();
})();
