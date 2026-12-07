"""Check generated bilingual articles without adding browser/build dependencies."""
import importlib.util
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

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
            assert sorted(a.math)==sorted(b.math), f'Changed/missing rendered math: {key}'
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

if __name__=='__main__':
    main()
