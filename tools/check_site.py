"""Check generated bilingual articles without adding browser/build dependencies."""
import importlib.util
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, urljoin, unquote

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('translations',Path(__file__).with_name('translate_site.py'))
tr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tr)

class Article(HTMLParser):
    def __init__(self,html):
        super().__init__(convert_charrefs=True)
        self.stack=[]
        self.math=[]
        self.codes=[]
        self.charts=[]
        self.headings=[]
        self.links=[]
        self.images=[]
        self.body=False
        self.buffer=None
        self.feed(html)

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        in_body=self.body or a.get('id')=='note-body'
        if a.get('id')=='note-body':
            assert 'notranslate' in a.get('class',''), 'Article body still uses node-level translation'
            self.body=True
        if tag=='a':
            self.links.append(a)
        if in_body:
            if re.fullmatch('h[1-6]',tag):self.headings.append(tag)
            if tag=='img':self.images.append(a.get('src'))
            if tag=='annotation' and a.get('encoding')=='application/x-tex':self.buffer=['math',[]]
            if tag=='pre' and any('code' in p[1].get('class','').split() for p in self.stack):self.buffer=['codes',[]]
            if tag=='pre' and 'chartjs-src' in a.get('class','').split():self.buffer=['charts',[]]
            if tag=='br' and self.buffer:self.buffer[1].append('\n')
        if tag not in ['img','br','hr','input','meta','link','source','wbr','area','base','col','embed','param','track']:
            self.stack.append((tag,a,in_body))

    def handle_data(self,text):
        if self.buffer:self.buffer[1].append(text)

    def handle_endtag(self,tag):
        if self.buffer and ((tag=='annotation' and self.buffer[0]=='math') or (tag=='pre' and self.buffer[0] in ['codes','charts'])):
            getattr(self,self.buffer[0]).append(''.join(self.buffer[1]).strip())
            self.buffer=None
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:
                del self.stack[i:]
                break
        self.body=bool(self.stack and self.stack[-1][2])

class Metadata(HTMLParser):
    def __init__(self,html):
        super().__init__(convert_charrefs=True)
        self.canonical=None
        self.meta={}
        self.assets=[]
        self.schemas=[]
        self.schema=None
        self.feed(html)

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta':self.meta[a.get('name',a.get('property',''))]=a.get('content','')
        if tag=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
        if tag=='link' and a.get('rel') in ['stylesheet','icon','preload']:self.assets.append(a.get('href',''))
        if tag in ['img','script'] and a.get('src'):self.assets.append(a['src'])
        if tag=='script' and a.get('type')=='application/ld+json':self.schema=[]

    def handle_data(self,data):
        if self.schema is not None:self.schema.append(data)

    def handle_endtag(self,tag):
        if tag=='script' and self.schema is not None:
            self.schemas.append(json.loads(''.join(self.schema)))
            self.schema=None

def check_discovery():
    public=ROOT/'public'
    hosts=['www.econfinny.com','blog.econfinny.com','econfinny.netlify.app','finneasy.github.io']
    metadata={}
    for path in public.rglob('*.html'):
        html=path.read_text()
        parsed=Metadata(html)
        metadata[path.resolve()]=parsed
        assert parsed.canonical and urlparse(parsed.canonical).hostname in hosts[:2], f'Bad canonical: {path}'
        assert parsed.meta.get('description'), f'Missing search description: {path}'
        assert parsed.schemas, f'Missing structured data: {path}'
        assert 'bootcss.com' not in html, f'Obsolete KaTeX CDN: {path}'
        for asset in parsed.assets:
            url=urlparse(urljoin('https://blog.econfinny.com/'+path.relative_to(public).as_posix(),asset))
            if url.hostname in hosts:
                target=public/unquote(url.path).lstrip('/')
                assert target.is_file(), f'Missing local asset: {path}: {asset}'
    ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
    production_paths={path.relative_to(public.resolve()).as_posix().lower():page for path,page in metadata.items()}
    total=0
    for name,host in [('sitemap.xml','blog.econfinny.com'),('academic-sitemap.xml','www.econfinny.com')]:
        urls=[node.text for node in ET.parse(public/name).findall('s:url/s:loc',ns)]
        assert urls and len(urls)==len(set(urls)), f'Empty/duplicate sitemap: {name}'
        for url in urls:
            parsed=urlparse(url)
            assert parsed.hostname==host and not parsed.query and not parsed.path.startswith('/pdf/'), f'Noncanonical sitemap URL: {url}'
            route='academic/index.html' if host.startswith('www.') else unquote(parsed.path).lstrip('/')+'index.html'
            assert route in production_paths, f'Sitemap page not generated: {url}'
            assert production_paths[route].canonical==url, f'Sitemap and canonical disagree: {url}'
        total+=len(urls)
    home=metadata[(public/'academic/index.html').resolve()]
    person=home.schemas[0]['mainEntity']
    assert person['name']=='Finneas Yuan' and 'Xuhui Yuan' in person['alternateName'] and '袁旭辉' in person['alternateName']
    for name,host in [('robots.txt','blog.econfinny.com'),('academic-robots.txt','www.econfinny.com')]:
        robots=(public/name).read_text()
        assert f'Sitemap: https://{host}/sitemap.xml' in robots
        assert not any('Disallow: '+asset in robots for asset in ['/css/','/js/','/img/','/fonts/'])
    print(f'Validated {total} canonical sitemap URLs, structured data, searchable names and all local image/script/style/font references.')

def check_math_fonts():
    """Catch renderer/CSS version drift and missing italic fonts, not just TeX parity."""
    public=ROOT/'public'
    sheets=set()
    used_classes=set()
    for page in public.rglob('*.html'):
        html=page.read_text()
        assert not re.search(r'https?://[^\s"\']*katex[^\s"\']*\.(?:css|js)',html), f'External/mismatched KaTeX asset: {page}'
        if 'class="katex"' not in html:continue
        styles=[a for a in Metadata(html).assets if re.search(r'/css/katex-[^/]+\.css$',a)]
        assert len(styles)==1, f'Expected a single local math stylesheet: {page}'
        sheets.add(public/styles[0].lstrip('/'))
        for font_class in ['mathdefault','mathnormal','mathit','boldsymbol']:
            if re.search(r'class="[^"]*\b'+font_class+r'\b',html):used_classes.add(font_class)
        assert 'katex-error' not in html, f'Invalid rendered equation: {page}'
    assert sheets, 'No math stylesheet found'
    for sheet in sheets:
        css=sheet.read_text()
        for font_class in used_classes:
            assert '.'+font_class in css, f'Rendered math class missing from CSS: {font_class}'
        assert 'KaTeX_Math' in css and 'font-style:italic' in css, 'Mathematical italic font rules missing'
        fonts=re.findall(r'url\(([^)]+)\)',css)
        assert fonts, f'No local math fonts in {sheet}'
        for font in fonts:
            assert not urlparse(font).scheme, f'External math font: {font}'
            assert (sheet.parent/font).is_file(), f'Missing mathematical font: {font}'
    print('Validated local math styles, renderer font classes and all mathematical font files.')

def check_shuoshuo():
    count = int(subprocess.check_output([
        'node','-e',
        "const fs=require('node:fs');const {parseShuoshuo}=require('./tools/shuoshuo');"
        "process.stdout.write(String(parseShuoshuo(fs.readFileSync('source/_data/shuoshuo.yml','utf8')).length));"
    ],cwd=ROOT,text=True))
    html=(ROOT/'public/shuoshuo/index.html').read_text()
    rendered=len(re.findall(r'<article\b[^>]*class="[^"]*\bshuoshuo-entry\b',html))
    assert rendered==count, f'Updates missing from rendered page: expected {count}, found {rendered}'
    print(f'Validated {count} rendered updates; the updates page cannot silently lose its data.')

def main():
    cache=json.loads(tr.CACHE.read_text())
    source=tr.articles()
    count=0
    for key,entry in cache['articles'].items():
        if key not in source:continue
        article=source[key]
        zh='/' + article['date'][:10].replace('-','/') + '/' + key + '/'
        en='/en/notes/'+key+'/'
        pages=[]
        for location,peer in [(zh,en),(en,zh)]:
            file=ROOT/'public'/location.lstrip('/')/'index.html'
            text=file.read_text()
            assert len(text)>1000, f'Empty/failed rendered page: {location}'
            assert '@@KEEP_' not in text, f'Unrestored translation marker: {location}'
            parsed=Article(text)
            assert any(a.get('href','').split('?')[0]==peer and 'data-set-language' in a for a in parsed.links), f'Missing language peer: {location}'
            pages.append(parsed)
        a,b=pages
        if entry['source_hash']==article['source_hash']:
            assert sorted(tr.localize_latex_text(math,entry.get('math_text_en')) for math in a.math)==sorted(b.math), f'Changed/missing rendered math: {key}'
            assert a.codes==b.codes, f'Changed code blocks: {key}'
            assert a.charts==b.charts, f'Changed chart data: {key}'
            assert a.headings==b.headings, f'Changed heading structure: {key}'
            assert a.images==b.images, f'Changed image URLs: {key}'
        count+=len(a.math)
    for path in (ROOT/'public').rglob('*.html'):
        html=path.read_text()
        assert html.strip(), f'Empty rendered HTML: {path}'
        for a in Article(html).links:
            if a.get('target')=='_blank':
                assert urlparse(a.get('href','')).path.lower().endswith('.pdf'), f'Non-PDF new tab: {path}'
    print(f'Validated {len(cache["articles"])} bilingual article pairs and {count} rendered formulas; code, charts, images, headings, peer links and tab policy intact.')
    check_discovery()
    check_math_fonts()
    check_shuoshuo()

if __name__=='__main__':
    main()
