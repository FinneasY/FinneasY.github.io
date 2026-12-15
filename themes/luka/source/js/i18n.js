/* Local bilingual copy + pre-generated English translations. No visitor translation API. */
(() => {
  const script = document.currentScript;
  const button = document.getElementById('languageToggle');
  const label = document.getElementById('languageLabel');
  const note = document.getElementById('translationNote');
  const noteText = note.textContent;
  const blocked = 'script,style,pre,code,math,.katex,.mermaid,textarea,#waline,.notranslate,[data-en]';
  const originals = new Map();
  const attributes = [];
  const explicit = [...document.querySelectorAll('[data-en]')].map(el => [el, el.textContent]);
  const originalTitle = document.title;
  const fixedLanguage = script.dataset.pageLanguage;
  const cookie = document.cookie.split('; ').find(v => v.startsWith('luka-language='))?.split('=')[1];
  let saved;
  try { saved = localStorage.getItem('luka-language'); } catch (e) {}
  let language = new URL(location.href).searchParams.get('lang') || fixedLanguage || cookie || saved || 'zh';
  if (!['zh','en'].includes(language)) language = 'zh';
  let desiredLanguage = language;
  let dictionary;
  let pending;
  let revision = 0;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.parentElement?.closest(blocked) && /[\u3400-\u9fff]/.test(node.data)) originals.set(node, node.data);
  }
  document.querySelectorAll('[title],[aria-label],[placeholder],[alt]').forEach(el => {
    if (el.closest('.notranslate,#waline')) return;
    for (const attr of ['title','aria-label','placeholder','alt']) {
      const value = el.getAttribute(attr);
      if (value && /[\u3400-\u9fff]/.test(value)) attributes.push([el,attr,value]);
    }
  });
  const load = () => pending ||= fetch(script.dataset.dictionary)
    .then(r => { if (!r.ok) throw new Error('Translation dictionary unavailable'); return r.json(); })
    .then(data => dictionary = data)
    .catch(error => { pending = null; throw error; });
  const translated = text => {
    const key = text.trim();
    if (!dictionary?.[key]) return text;
    const start = text.indexOf(key);
    return text.slice(0,start) + dictionary[key] + text.slice(start+key.length);
  };
  const persist = value => {
    try { localStorage.setItem('luka-language',value); } catch (e) {}
    if (location.hostname === 'econfinny.com' || location.hostname.endsWith('.econfinny.com')) {
      document.cookie = `luka-language=${value}; Path=/; Domain=econfinny.com; Max-Age=31536000; SameSite=Lax; Secure`;
    }
  };
  const readerKey = script.dataset.noteId ? 'luka-reader-'+script.dataset.noteId : null;
  const readerHeadings = () => [...document.querySelectorAll('#note-body h1,#note-body h2,#note-body h3,#note-body h4,#note-body h5,#note-body h6')];
  const rememberReader = value => {
    if (!readerKey) return;
    const headings = readerHeadings();
    let index = -1;
    headings.forEach((heading,i) => { if(heading.getBoundingClientRect().top <= 120) index=i; });
    let ratio = 0;
    if(index >= 0) {
      const top = headings[index].getBoundingClientRect().top+window.scrollY;
      const next = headings[index+1]?.getBoundingClientRect().top+window.scrollY || document.getElementById('note-body').getBoundingClientRect().bottom+window.scrollY;
      ratio = Math.max(0,Math.min(1,(window.scrollY-top)/Math.max(1,next-top)));
    }
    try { sessionStorage.setItem(readerKey,JSON.stringify({index,ratio,language:value,time:Date.now()})); } catch(e) {}
  };
  const restoreReader = () => {
    if(!readerKey) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(readerKey));
      if(!saved || saved.language !== fixedLanguage || Date.now()-saved.time > 60000) return;
      sessionStorage.removeItem(readerKey);
      const headings = readerHeadings();
      let top = 0;
      if(saved.index >= 0 && headings[saved.index]) {
        const start = headings[saved.index].getBoundingClientRect().top+window.scrollY;
        const end = headings[saved.index+1]?.getBoundingClientRect().top+window.scrollY || document.getElementById('note-body').getBoundingClientRect().bottom+window.scrollY;
        top = Math.max(0,start+(end-start)*saved.ratio);
      }
      const previous = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior='auto';
      window.scrollTo({top,behavior:'instant'});
      requestAnimationFrame(()=>document.documentElement.style.scrollBehavior=previous);
    } catch(e) {}
  };
  const routeToEdition = (value, replace = false) => {
    const path = value === 'en' ? script.dataset.urlEn : script.dataset.urlZh;
    if (!path) return false;
    const destination = new URL(path, location.href);
    if (destination.pathname === location.pathname) return false;
    destination.searchParams.set('lang',value);
    persist(value);
    rememberReader(value);
    if (replace) location.replace(destination.href); else location.assign(destination.href);
    return true;
  };
  const render = value => {
    document.documentElement.lang = value === 'en' ? 'en' : 'zh-CN';
    document.documentElement.dataset.language = value;
    explicit.forEach(([el,source]) => { el.textContent = value === 'en' ? el.dataset.en : source; });
    originals.forEach((source,node) => { node.data = value === 'en' ? translated(source) : source; });
    attributes.forEach(([el,attr,source]) => el.setAttribute(attr,value === 'en' ? translated(source) : source));
    document.title = value === 'en' ? (script.dataset.titleEn || translated(originalTitle)) : (script.dataset.titleZh || originalTitle);
    label.textContent = value === 'en' ? '中文' : 'EN';
    button.setAttribute('aria-label',value === 'en' ? '切换到中文' : 'Switch to English');
    button.setAttribute('aria-pressed',String(value === 'en'));
    note.hidden = value !== 'en' || script.dataset.academic === 'true' || !!script.dataset.urlEn;
    note.textContent = noteText;
    const url = new URL(location.href);
    url.searchParams.set('lang',value);
    history.replaceState(null,'',url);
    document.querySelectorAll('a[data-note-zh][data-note-en]').forEach(anchor => {
      anchor.href = value === 'en' ? anchor.dataset.noteEn : anchor.dataset.noteZh;
    });
    document.dispatchEvent(new CustomEvent('luka:language',{detail:{language:value}}));
  };
  const change = async value => {
    if ((fixedLanguage && value !== fixedLanguage) || (!fixedLanguage && script.dataset.urlEn && value === 'en')) {
      if (routeToEdition(value)) return;
    }
    const request = ++revision;
    button.setAttribute('aria-busy','true');
    try {
      if (value === 'en') await load();
      if (request !== revision) return;
      language = value;
      render(value);
      persist(value);
    } catch (error) {
      // Stay in the original language if the static asset could not be loaded.
      note.hidden = false;
      note.textContent = 'English could not load. Please click EN to retry. / 英文加载失败，请重试。';
      console.error(error);
    } finally {
      if (request === revision) button.removeAttribute('aria-busy');
    }
  };
  button.addEventListener('click',() => {
    desiredLanguage = desiredLanguage === 'en' ? 'zh' : 'en';
    change(desiredLanguage);
  });
  // Query parameters also carry language between www, blog, Netlify and Pages.
  document.addEventListener('click',event => {
    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    if(anchor.dataset.setLanguage) rememberReader(anchor.dataset.setLanguage);
    const url = new URL(anchor.href,location.href);
    if (url.hash && url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return;
    const known = ['www.econfinny.com','blog.econfinny.com','econfinny.netlify.app','finneasy.github.io',location.hostname];
    if (['http:','https:'].includes(url.protocol) && known.includes(url.hostname) && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)) {
      url.searchParams.set('lang',anchor.dataset.setLanguage || language);
      anchor.href = url.href;
    }
  });
  if ((fixedLanguage && language !== fixedLanguage) || (!fixedLanguage && script.dataset.urlEn && language === 'en')) {
    if (routeToEdition(language,true)) return;
  }
  persist(language);
  const ready = language === 'en' ? change('en') : Promise.resolve();
  ready.then(() => {
    const restore = () => Promise.resolve(document.fonts?.ready).then(()=>requestAnimationFrame(restoreReader));
    if(document.readyState === 'complete') restore(); else window.addEventListener('load',restore,{once:true});
  });
})();
