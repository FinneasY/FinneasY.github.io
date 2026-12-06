'use strict';

const {escapeHTML, stripHTML} = require('hexo-util');
// Legacy themes installed several Markdown renderers. Select the math-aware one
// after plugin loading so fresh CI builds cannot depend on registration order.
hexo.extend.filter.register('after_init', () => {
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
