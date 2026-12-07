'use strict';

const {escapeHTML, stripHTML} = require('hexo-util');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const sha = value => createHash('sha256').update(value).digest('hex');
const cachePath = path.join(hexo.source_dir,'_data/translations-en.json');
const readTranslations = () => JSON.parse(fs.readFileSync(cachePath,'utf8'));
const postId = post => String(post.translation_id || post.urlname || post.slug);
// Renderer HTML and font class names must share one KaTeX version. Serve its
// assets locally so a blocked CDN cannot silently replace mathematical italics.
const mathPlugin = require.resolve('@abreto/markdown-it-katex');
const mathRequire = require('node:module').createRequire(mathPlugin);
const katexRoot = path.dirname(mathRequire.resolve('katex/package.json'));
const katexVersion = JSON.parse(fs.readFileSync(path.join(katexRoot,'package.json'),'utf8')).version;
const mathStylesheet = '/css/katex-'+katexVersion+'.css';
hexo.extend.helper.register('luka_math_stylesheet', () => mathStylesheet);
hexo.extend.generator.register('luka-math-assets', () => {
  const css = fs.readFileSync(path.join(katexRoot,'dist/katex.min.css'),'utf8')
    .replace(/,url\([^)]*\.(?:woff|ttf)\)\s*format\([^)]*\)/g,'')
    .replace(/url\(fonts\//g,'url(../fonts/katex/');
  const fonts = fs.readdirSync(path.join(katexRoot,'dist/fonts')).filter(name=>name.endsWith('.woff2'));
  return [
    {path:mathStylesheet.slice(1),data:css},
    {path:'fonts/katex/LICENSE.txt',data:fs.readFileSync(path.join(katexRoot,'LICENSE'))},
    ...fonts.map(name=>({path:'fonts/katex/'+name,data:fs.readFileSync(path.join(katexRoot,'dist/fonts',name))})),
  ];
});
hexo.extend.helper.register('luka_asset', asset => asset+'?v='+sha(fs.readFileSync(path.join(hexo.theme_dir,'source',asset.replace(/^\//,'')))).slice(0,12));
const notePair = page => {
  const id = String(page.translation_id || page.urlname || '');
  if (!id) return null;
  const original = hexo.model('Post').toArray().find(post => postId(post) === id);
  if (!original) return null;
  const cache = readTranslations();
  const entry = cache.articles[id];
  if (!entry) return null;
  const outdated = entry.source_hash !== sha(fs.readFileSync(path.join(hexo.source_dir,entry.source_path))) || entry.glossary_hash !== sha(fs.readFileSync(path.join(hexo.source_dir,'_data/economics-glossary.json'))) || entry.translation_revision !== cache.translation_revision;
  const state = outdated ? 'needs_update' : entry.reviewed ? 'reviewed' : 'draft';
  const english = {...entry,title:entry.title_en,description:entry.description_en,translation_status:state};
  return {id,original,english,zh:'/'+original.path,en:'/en/notes/'+id+'/'};
};
hexo.extend.helper.register('luka_pair', notePair);
hexo.extend.helper.register('luka_neighbors', page => {
  const posts = hexo.model('Post').sort('date',-1).toArray();
  const index = posts.findIndex(p => postId(p) === String(page.translation_id || page.urlname));
  return index < 0 ? [] : [posts[index-1],posts[index+1]].filter(Boolean);
});
hexo.extend.generator.register('luka-english-notes', async () => {
  const routes = [{path:'en/notes/index.html',layout:'notes',data:{title:'Notes',layout:'notes',ui_language:'en',comments:false}}];
  for (const post of hexo.model('Post').toArray()) {
    const pair = notePair(post);
    if (!pair) continue;
    const rendered = await hexo.post.render(path.join(hexo.source_dir,post.source),{
      content:pair.english.content_en,source:post.source,engine:'markdown',title:pair.english.title,
      layout:'post',date:post.date,updated:post.updated,path:pair.en.slice(1),
    });
    routes.push({path:pair.en.slice(1)+'index.html',layout:'post',data:{...rendered,
      title:pair.english.title,date:post.date,updated:post.updated,translation_id:pair.id,
      note_language:'en',lang:'en',comments:post.comments,canonical:hexo.config.url+pair.en,
    }});
  }
  return routes;
});
hexo.extend.generator.register('luka-ui-dictionary', () => {
  const overrides = JSON.parse(fs.readFileSync(path.join(hexo.source_dir,'_data/english-overrides.json'),'utf8'));
  const dictionary = {...overrides};
  for (const [source,target] of Object.entries(overrides)) {
    dictionary[source+" · Finneas's"] = target+' · Finneas';
    dictionary['← '+source] = '← '+target;
    dictionary[source+' →'] = target+' →';
    dictionary['# '+source] = '# '+target;
  }
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  for (let year=2024;year<=new Date().getFullYear()+1;year++) {
    dictionary[year+' 年'] = String(year);
    months.forEach((month,index)=>dictionary[year+' 年 '+(index+1)+' 月'] = month+' '+year);
  }
  return {path:'js/translations-en.json',data:JSON.stringify(dictionary)};
});
// Both editions explicitly share the math-aware Markdown renderer.
hexo.extend.filter.register('after_init', () => {
  // Luka provides one current KaTeX stylesheet; drop the renderer’s obsolete CDN injection.
  hexo.extend.filter.unregister('after_render:html', require('hexo-renderer-markdown-it-katex/lib/katex').filter);
  const renderer = require('hexo-renderer-markdown-it-katex/lib/renderer');
  for (const extension of ['md','markdown','mkd','mkdn','mdwn','mdtxt','mdtext']) {
    hexo.extend.renderer.register(extension, 'html', renderer, true);
  }
}, 1000);
const md = text => hexo.render.renderSync({text: String(text || ''), engine: 'markdown'});
// Keep rendered links consistent even when content contains explicit target attributes.
hexo.extend.filter.register('after_render:html', html => html.replace(/<a\b[^>]*>/gi, tag => {
  const href = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] || '';
  const cleaned = tag.replace(/\s+target\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return /\.pdf(?:[?#]|$)/i.test(href) ? cleaned.replace(/>$/, ' target="_blank">') : cleaned;
}));
hexo.extend.helper.register('luka_bi', (zh, en) => `<span data-en="${escapeHTML(en || zh)}">${escapeHTML(zh)}</span>`);
hexo.extend.helper.register('luka_summary', (post, limit = 150) => {
  const text = stripHTML(post.description || post.excerpt || post.content || '')
    .replace(/\{%[\s\S]*?%\}/g, '').replace(/\s+/g, ' ').trim();
  return text.length > limit ? text.slice(0, limit) + '…' : text;
});

// Preserve the tags already used in the original Markdown without loading Butterfly.
hexo.extend.tag.register('note', (args, content) =>
  `<aside class="note ${escapeHTML(args.join(' '))}">${md(content)}</aside>`, {ends:true});
hexo.extend.tag.register('timeline', (args, content) => {
  const entries = [...content.matchAll(/<!--\s*timeline (.*?)\s*-->\s*([\s\S]*?)<!--\s*endtimeline\s*-->/g)];
  return `<div class="timeline">${entries.map(([, date, body]) => `<article class="timeline-entry"><p class="timeline-date">${escapeHTML(date)}</p>${md(body)}</article>`).join('')}</div>`;
}, {ends:true});
hexo.extend.tag.register('tabs', (args, content) => {
  const entries = [...content.matchAll(/<!--\s*tab (.*?)\s*-->\s*([\s\S]*?)<!--\s*endtab\s*-->/g)];
  return `<div class="tabs">${entries.map(([, title, body], i) => `<details${i === 0 ? ' open' : ''}><summary>${escapeHTML(title.split('@')[0])}</summary>${md(body)}</details>`).join('')}</div>`;
}, {ends:true});
hexo.extend.tag.register('btn', args => {
  const [href, label] = args.join(' ').split(',').map(s=>s.trim());
  return `<a class="btn-cv" href="${escapeHTML(href || '#')}">${escapeHTML(label || href)}</a>`;
});
hexo.extend.tag.register('chartjs', (args, content) => {
  const chart = content.match(/<!--\s*chart\s*-->\s*([\s\S]*?)<!--\s*endchart\s*-->/);
  const desc = content.match(/<!--\s*desc\s*-->\s*([\s\S]*?)<!--\s*enddesc\s*-->/);
  if (!chart) throw new Error('chartjs tag is missing its chart configuration');
  JSON.parse(chart[1]);
  return `<figure class="chartjs-container"><pre class="chartjs-src" hidden>${escapeHTML(chart[1])}</pre><canvas role="img" aria-label="文章中的数据图表"></canvas><figcaption>${desc ? md(desc[1]) : ''}</figcaption></figure>`;
}, {ends:true});
hexo.extend.tag.register('mermaid', (args, content) =>
  `<pre class="mermaid">${escapeHTML(content)}</pre>`, {ends:true});

hexo.extend.generator.register('luka-404', () => ({
  path:'404.html', layout:'page', data:{title:'这一页还没有写下', comments:false, content:'<p>页面可能已移动，或链接有误。</p><p><a href="/notes/">浏览全部笔记 →</a></p>'}
}));
