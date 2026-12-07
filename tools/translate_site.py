#!/usr/bin/env python3
"""Offline article cache: status | export ID --output FILE | import ID FILE |
review ID | export-english ID --output FILE | proofread ID FILE |
accept-candidate ID | reconcile | check. No API/model/HTML extraction.
"""
import argparse
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'source/_data/translations-en.json'
GLOSSARY = ROOT / 'source/_data/economics-glossary.json'
REVISION = 'codex-full-context-v1'

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()

def read_json(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')

def articles():
    result = {}
    for path in sorted((ROOT / 'source/_posts').rglob('*.md')):
        raw = path.read_bytes().decode('utf-8')
        match = re.match(r'^---\r?\n(.*?)\r?\n---\r?\n(.*)',raw,re.S)
        if not match:
            raise ValueError(f'Missing front matter: {path}')
        def field(name, default=''):
            found = re.search(r'^' + name + r':\s*(.*?)\s*$', match[1], re.M)
            return found[1].strip('"\'') if found else default
        key = field('urlname',path.stem)
        if key in result:
            raise ValueError(f'Duplicate stable ID: {key}')
        result[key] = {'id':key,'source_path':path.relative_to(ROOT/'source').as_posix(),
                       'title':field('title'), 'description':field('description'),
                       'date':field('date'), 'source_hash':digest(raw),'content':match[2]}
    return result

# Protect complete blocks before math/URLs. Full original context is also exported.
PATTERNS = [
    ('code', re.compile(r'(?ms)^[ \t]*(`{3,}|~{3,})[^\n]*\n.*?^[ \t]*\1[ \t]*(?=\n|$)')),
    ('chart', re.compile(r'<!--\s*chart\s*-->.*?<!--\s*endchart\s*-->',re.S)),
    ('mermaid',re.compile(r'\{%\s*mermaid.*?%\}.*?\{%\s*endmermaid\s*%\}',re.S)),
    ('display_math',re.compile(r'(?<!\\)\$\$.*?(?<!\\)\$\$',re.S)),
    ('math',re.compile(r'\\\[.*?\\\]|\\\(.*?\\\)',re.S)),
    ('inline_math',re.compile(r'(?<![\\$])\$(?!\$)(?:\\.|[^$\n])+?(?<!\\)\$(?!\$)')),
    ('inline_code',re.compile(r'(`+)[^`\n]+?\1')),
    ('destination',re.compile(r'(?<=\]\()[^\n]*?(?=\))')),
    ('html_url',re.compile(r'\b(?:src|href)\s*=\s*(["\']).*?\1')),
    ('directive',re.compile(r'\{%.*?%\}|<!--.*?-->',re.S)),
]

def protect(markdown):
    tokens = []
    masked = markdown
    for kind, pattern in PATTERNS:
        def save(match):
            token = f'@@KEEP_{len(tokens):04d}@@'
            tokens.append({'token':token,'kind':kind,'text':match[0]})
            return token
        masked = pattern.sub(save,masked)
    return masked,tokens

def restore(masked,tokens):
    for token in reversed(tokens):
        if masked.count(token['token']) != 1:
            raise ValueError(f'Protected token missing or repeated: {token["token"]}')
        masked = masked.replace(token['token'],token['text'])
    if re.search(r'@@KEEP_\d+@@',masked):
        raise ValueError('Unknown protected token')
    return masked

def localize_latex_text(latex,translations=None):
    """Translate declared plain-text labels only; never replace mathematical TeX."""
    translations = translations or {}
    for source,target in translations.items():
        if not isinstance(target,str) or not source or re.search(r'[{}\\$\n]',source+target):
            raise ValueError('Math text translations must be plain labels without TeX commands')
    return re.sub(r'\\text\{([^{}\\\n]*)\}',lambda m:r'\text{'+translations.get(m[1],m[1])+'}',latex)

def localize_math_text(markdown,translations=None):
    if not translations:
        return markdown
    masked,tokens = protect(markdown)
    for token in tokens:
        if token['kind'] in ['display_math','math','inline_math']:
            token['text'] = localize_latex_text(token['text'],translations)
    return restore(masked,tokens)

def signature(markdown):
    masked,tokens = protect(markdown)
    return {
        'protected':sorted((t['kind'],digest(t['text'])) for t in tokens),
        'blocks':[(t['kind'],digest(t['text'])) for t in tokens if t['kind'] in ['code','chart','mermaid','display_math']],
        'headings':re.findall(r'^(#{1,6})\s+',masked,re.M),
        'lists':re.findall(r'^([ \t]*(?:[-+*]|\d+[.)]))\s+',masked,re.M),
        'tables':[line.count('|') for line in masked.splitlines() if line.lstrip().startswith('|')],
        'footnotes':re.findall(r'\[\^([^\]]+)\]',masked),
        'bold':len(re.findall(r'\*\*|__',masked)),
    }

def status(entry,article,glossary_hash):
    if not entry:
        return 'missing'
    if (entry.get('source_hash') != article['source_hash'] or
        entry.get('glossary_hash') != glossary_hash or
        entry.get('translation_revision') != REVISION):
        return 'needs_update'
    return 'reviewed' if entry.get('reviewed') else 'draft'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['status','export','import','review','export-english','proofread','accept-candidate','reconcile','check'])
    parser.add_argument('id',nargs='?')
    parser.add_argument('file',nargs='?',type=Path)
    parser.add_argument('--output',type=Path)
    args = parser.parse_args()
    source = articles()
    cache = read_json(CACHE,{'schema_version':2,'articles':{}})
    glossary = read_json(GLOSSARY,{})
    glossary_hash = digest(GLOSSARY.read_bytes().decode('utf-8'))
    entries = cache['articles']
    if args.command in ['status','reconcile','check']:
        errors = []
        for key,article in source.items():
            entry = entries.get(key)
            state = status(entry,article,glossary_hash)
            print(f'{state:13} {key}')
            if args.command == 'reconcile' and entry:
                entry['status'] = state
            if args.command == 'check' and entry:
                actual = json.loads(json.dumps(signature(entry['content_en'])))
                if not entry.get('structure_signature') or actual != entry['structure_signature']:
                    errors.append(key+': protected content or Markdown structure changed')
                if state != 'needs_update' and actual != json.loads(json.dumps(signature(localize_math_text(article['content'],entry.get('math_text_en'))))):
                    errors.append(key+': English no longer matches the Chinese structure')
            if args.command == 'check' and not entry:
                print('  Chinese-only until translation import; deployment needs no LLM.')
        if args.command == 'reconcile':
            cache['translation_revision'] = REVISION
            write_json(CACHE,cache)
        if errors:
            raise ValueError('\n'.join(errors))
        return
    if args.id not in source:
        raise ValueError('Unknown article ID; use status to list IDs')
    article = source[args.id]
    entry = entries.get(args.id)
    timestamp = datetime.now(timezone.utc).isoformat(timespec='seconds')
    if args.command == 'export-english':
        if not entry:
            raise ValueError('No English translation cached')
        if args.output:
            args.output.write_text(entry['content_en'])
        else:
            print(entry['content_en'])
        return
    if args.command == 'export':
        masked,tokens = protect(article['content'])
        request = {
            'instruction':'Translate this complete economics article into fluent academic English. Read the full original and glossary first. Preserve every heading level, list, table, emphasis, footnote and @@KEEP token exactly once in place. Do not summarize, omit content, add claims, or change mathematics. Return JSON with source_hash, title_en, description_en and content_masked (the entire translated Markdown). For long articles translate by section while retaining the complete article and glossary as shared context.',
            'id':args.id,'source_hash':article['source_hash'],'title':article['title'],
            'description':article['description'],'glossary':glossary,
            'full_article':article['content'],'content_masked':masked,'protected_tokens':tokens,
        }
        request['math_text_instruction'] = 'Optional math_text_en maps literal labels inside \\text{...} to English. All mathematical TeX remains protected. Supply content_en with localized labels, or content_masked plus this map.'
        if args.output:
            write_json(args.output,request)
        else:
            print(json.dumps(request,ensure_ascii=False,indent=2))
        return
    if args.command == 'import':
        if not args.file:
            raise ValueError('Supply response JSON file')
        response = read_json(args.file)
        if response.get('source_hash') != article['source_hash']:
            raise ValueError('Chinese source changed after export; export it again')
        content = restore(response['content_masked'],protect(article['content'])[1]) if 'content_masked' in response else response['content_en']
        labels = response.get('math_text_en',{})
        content = localize_math_text(content,labels)
        expected = signature(localize_math_text(article['content'],labels))
        if signature(content) != expected:
            raise ValueError('Translation changed math, code, links, or Markdown structure')
        candidate = {'source_path':article['source_path'],'source_hash':article['source_hash'],
                     'glossary_hash':glossary_hash,'translation_revision':REVISION,
                     'translator':response.get('translator','Codex / full-article context'),
                     'title_en':response['title_en'],'description_en':response.get('description_en',''),
                     'content_en':content,'structure_signature':expected,'translated_at':timestamp,
                     'reviewed':False,'status':'draft'}
        if labels:
            candidate['math_text_en'] = labels
        if entry and entry.get('reviewed'):
            entry['candidate'] = candidate
            entry['status'] = status(entry,article,glossary_hash)
            print('Reviewed text preserved. New translation saved as candidate; accept-candidate explicitly to replace it.')
        else:
            entries[args.id] = candidate
    elif args.command in ['review','proofread']:
        if not entry or status(entry,article,glossary_hash) == 'needs_update':
            raise ValueError('Cannot mark a missing or stale translation as reviewed')
        if args.command == 'proofread':
            if not args.file:
                raise ValueError('Supply the manually proofread Markdown file')
            edited = args.file.read_text()
            if signature(edited) != signature(localize_math_text(article['content'],entry.get('math_text_en'))):
                raise ValueError('Proofreading changed math, code, links, or Markdown structure')
            entry['content_en'] = edited
        if json.loads(json.dumps(signature(entry['content_en']))) != entry['structure_signature']:
            raise ValueError('Repair protected content before marking as reviewed')
        entry.update(reviewed=True,status='reviewed',reviewed_at=timestamp)
    elif args.command == 'accept-candidate':
        if not entry or 'candidate' not in entry:
            raise ValueError('No candidate to accept')
        candidate = entry['candidate']
        if status(candidate,article,glossary_hash) == 'needs_update':
            raise ValueError('Candidate is already stale')
        candidate['previous_reviewed'] = {k:v for k,v in entry.items() if k not in ['candidate','previous_reviewed']}
        entries[args.id] = candidate
    cache['translation_revision'] = REVISION
    write_json(CACHE,cache)

if __name__ == '__main__':
    main()
