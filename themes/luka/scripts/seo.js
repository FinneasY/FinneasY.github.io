'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {escapeHTML, stripHTML} = require('hexo-util');
const xmlEscape = value => escapeHTML(value).replace(/&#x2F;/g,'/');
const blog = () => hexo.theme.config.blog_url.replace(/\/$/, '');
const home = () => hexo.theme.config.homepage_url.replace(/\/$/, '') + '/';
// Netlify normalizes Latin path characters to lowercase. Advertise the final URL,
// while preserving the original article routes and mirror navigation.
const cleanPath = value => '/' + String(value || '').replace(/^\//, '').replace(/index\.html$/, '').toLowerCase();
hexo.extend.helper.register('luka_canonical_path',cleanPath);
const text = (value, limit = 200) => stripHTML(String(value || '')).replace(/\s+/g, ' ').trim().slice(0, limit);
const iso = value => value && Number.isFinite(new Date(value).getTime()) ? new Date(value).toISOString() : undefined;
const pairFor = page => hexo.extend.helper.get('luka_pair')(page);

hexo.extend.helper.register('luka_seo', function(page, isHome) {
  const pair = pairFor(page);
  const en = page.note_language === 'en' || page.ui_language === 'en';
  const academic = !!page.academic;
  const notes = isHome || page.layout === 'notes';
  const canonical = academic ? home() : notes ? blog() + (en ? '/en/notes/' : '/notes/') : blog() + cleanPath(page.path);
  const zhTitle = academic ? '袁旭辉 Xuhui Yuan (Finneas Yuan) | 学术主页 · econFinny' : notes ? '经济学笔记 | 袁旭辉 Xuhui Yuan · econFinny' : (pair ? pair.original.title : page.title || '经济学笔记') + ' | econFinny';
  const enTitle = academic ? 'Xuhui Yuan (Finneas Yuan) | Academic Homepage · econFinny' : notes ? 'Economics Notes | Xuhui Yuan (Finneas Yuan) · econFinny' : (pair ? pair.english.title : page.title || 'Economics Notes') + ' | econFinny';
  const description = academic
    ? '袁旭辉 Xuhui Yuan（Finneas Yuan）的学术主页。中央民族大学金融硕士生、加州大学伯克利分校访学学生，研究兴趣为劳动经济学、行为经济学与应用微观经济学。研究论文、教育经历与 CV。'
    : notes ? (en ? 'Economics notes by Xuhui Yuan (Finneas Yuan): labor economics, behavioral economics, applied microeconomics, econometrics, macroeconomics, and finance.' : hexo.config.description)
    : text(en && pair ? pair.english.description : page.description || page.excerpt || page.content || hexo.config.description);
  const person = {'@type':'Person','@id':home()+'#person',name:'Finneas Yuan',alternateName:['Xuhui Yuan','袁旭辉','Finneas'],url:home(),image:home().slice(0,-1)+hexo.theme.config.avatar,sameAs:[hexo.theme.config.github],knowsAbout:['Labor economics','Behavioral economics','Applied microeconomics']};
  const article = page.layout === 'post';
  const schema = academic
    ? {'@context':'https://schema.org','@type':'ProfilePage',url:canonical,name:en ? enTitle : zhTitle,mainEntity:person}
    : {'@context':'https://schema.org','@type':article ? 'BlogPosting' : 'WebPage',url:canonical,headline:en ? enTitle : zhTitle,description,inLanguage:en ? 'en' : 'zh-CN',author:person,...(article ? {datePublished:iso(page.date),dateModified:iso(page.updated || page.date),mainEntityOfPage:canonical} : {})};
  return {title:en ? enTitle : zhTitle,zhTitle,enTitle,description,canonical,image:person.image,type:article ? 'article' : 'website',robots:page.path === '404.html' ? 'noindex,follow' : 'index,follow,max-image-preview:large',schema:JSON.stringify(schema).replace(/</g,'\\u003c')};
});

hexo.extend.generator.register('luka-sitemaps', locals => {
  const cache = JSON.parse(fs.readFileSync(path.join(hexo.source_dir,'_data/translations-en.json'),'utf8'));
  const entries = new Map();
  const add = (url, modified, alternate) => entries.set(url,{url,modified:iso(modified),alternate});
  add(blog()+'/notes/');
  add(blog()+'/en/notes/');
  add(blog()+'/archives/');
  for (const post of locals.posts.toArray()) {
    if (post.sitemap === false) continue;
    const pair = pairFor(post);
    const alternates = pair ? {zh:blog()+cleanPath(pair.zh),en:blog()+cleanPath(pair.en)} : null;
    add(blog()+cleanPath(post.path),post.updated || post.date,alternates);
    if (pair) {
      const entry=cache.articles[pair.id];
      const updated=[iso(post.updated || post.date),iso(entry.translated_at)].filter(Boolean).sort().pop();
      add(blog()+cleanPath(pair.en),updated,alternates);
    }
  }
  for (const page of locals.pages.toArray()) {
    if (!page.academic && page.sitemap !== false) add(blog()+cleanPath(page.path));
  }
  for (const collection of [locals.categories,locals.tags]) {
    for (const item of collection.toArray()) add(blog()+cleanPath(item.path));
  }
  const xml = values => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + [...values].map(({url,modified,alternate})=>'<url><loc>'+xmlEscape(url)+'</loc>'+(modified ? '<lastmod>'+modified+'</lastmod>' : '')+(alternate ? '<xhtml:link rel="alternate" hreflang="zh-CN" href="'+xmlEscape(alternate.zh)+'"/><xhtml:link rel="alternate" hreflang="en" href="'+xmlEscape(alternate.en)+'"/>' : '')+'</url>').join('\n')+'\n</urlset>\n';
  const robots = fs.readFileSync(path.join(hexo.source_dir,'robots.txt'),'utf8').replace(blog()+'/sitemap.xml',home()+'sitemap.xml');
  return [
    {path:'sitemap.xml',data:xml(entries.values())},
    {path:'academic-sitemap.xml',data:xml([{url:home()}])},
    {path:'academic-robots.txt',data:robots},
  ];
});
