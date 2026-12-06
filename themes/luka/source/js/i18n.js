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
  const cookie = document.cookie.split('; ').find(v => v.startsWith('luka-language='))?.split('=')[1];
  let saved;
  try { saved = localStorage.getItem('luka-language'); } catch (e) {}
  let language = new URL(location.href).searchParams.get('lang') || cookie || saved || 'zh';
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
  document.querySelectorAll('[title],[aria-label],[placeholder],[data-search]').forEach(el => {
    if (el.closest('.notranslate,#waline')) return;
    for (const attr of ['title','aria-label','placeholder']) {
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
  const render = value => {
    document.documentElement.lang = value === 'en' ? 'en' : 'zh-CN';
    document.documentElement.dataset.language = value;
    explicit.forEach(([el,source]) => { el.textContent = value === 'en' ? el.dataset.en : source; });
    originals.forEach((source,node) => { node.data = value === 'en' ? translated(source) : source; });
    attributes.forEach(([el,attr,source]) => el.setAttribute(attr,value === 'en' ? translated(source) : source));
    document.title = value === 'en' ? translated(originalTitle) : originalTitle;
    label.textContent = value === 'en' ? '中文' : 'EN';
    button.setAttribute('aria-label',value === 'en' ? '切换到中文' : 'Switch to English');
    button.setAttribute('aria-pressed',String(value === 'en'));
    note.hidden = value !== 'en' || script.dataset.academic === 'true';
    note.textContent = noteText;
    const url = new URL(location.href);
    url.searchParams.set('lang',value);
    history.replaceState(null,'',url);
    document.dispatchEvent(new CustomEvent('luka:language',{detail:{language:value}}));
  };
  const change = async value => {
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
    const url = new URL(anchor.href,location.href);
    const known = ['www.econfinny.com','blog.econfinny.com','econfinny.netlify.app','finneasy.github.io',location.hostname];
    if (['http:','https:'].includes(url.protocol) && known.includes(url.hostname) && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)) {
      url.searchParams.set('lang',language);
      anchor.href = url.href;
    }
  });
  if (language === 'en') change('en');
})();
