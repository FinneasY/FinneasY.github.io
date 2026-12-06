#!/usr/bin/env python3
"""Generate static English copy locally. Never sends site text to a translation API.

uv run --with ctranslate2==4.7.1 --with sentencepiece==0.2.1 python \
    tools/translate_site.py --model-dir /path/to/translate-zh_en-1_9
Run npm run build before extraction and again after this generator.
"""
import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'themes/luka/source/js/translations-en.json'
OVERRIDES = ROOT / 'source/_data/english-overrides.json'
CJK = re.compile(r'[\u3400-\u9fff]')
BLOCKED = {'script','style','pre','code','math','textarea','template'}
CLASSES = {'katex','mermaid','notranslate'}
VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}

class CopyParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.texts = set()

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        excluded = (bool(self.stack and self.stack[-1][1]) or tag in BLOCKED
                    or bool(set(attr.get('class','').split()) & CLASSES)
                    or 'data-en' in attr or attr.get('id') == 'waline')
        if not excluded:
            for key in ('title','aria-label','placeholder','alt'):
                if CJK.search(attr.get(key,'')):
                    self.texts.add(attr[key].strip())
        if tag not in VOID:
            self.stack.append((tag, excluded))

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        text = data.strip()
        if text and CJK.search(text) and not (self.stack and self.stack[-1][1]):
            self.texts.add(text)

def strings():
    result = set()
    for path in (ROOT/'public').rglob('*.html'):
        parser = CopyParser()
        parser.feed(path.read_text())
        result |= parser.texts
    return result

def main():
    args = argparse.ArgumentParser()
    args.add_argument('--model-dir',type=Path)
    args.add_argument('--check',action='store_true',help='Fail if any visible source text has no English copy')
    opts = args.parse_args()
    known = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    overrides = json.loads(OVERRIDES.read_text())
    known.update(overrides)
    # Argos SentencePiece models can retain whitespace markers in decoded pieces.
    known = {key:value.replace('▁',' ').strip() for key,value in known.items()}
    required = strings()
    for source,target in overrides.items():
        for original,english in ((source + " · Finneas's",target + ' · Finneas'),('← ' + source,'← ' + target),(source + ' →',target + ' →'),('# ' + source,'# ' + target)):
            if original in required:
                known[original] = english
    missing = sorted(required - known.keys())
    print(f'Visible source strings: {len(required)}; new translations needed: {len(missing)}',flush=True)
    if opts.check:
        if missing:
            print(json.dumps(missing[:15],ensure_ascii=False,indent=2))
            raise SystemExit(1)
        return
    if missing:
        if not opts.model_dir:
            raise SystemExit('Pass --model-dir pointing to an extracted Argos zh_en model.')
        import ctranslate2
        import sentencepiece
        sp = sentencepiece.SentencePieceProcessor(model_file=str(opts.model_dir/'sentencepiece.model'))
        translator = ctranslate2.Translator(str(opts.model_dir/'model'),device='cpu',compute_type='int8',inter_threads=2,intra_threads=4)
        # Translate sentences separately to avoid truncating long article paragraphs.
        segments = []
        owners = []
        for text in missing:
            parts = re.split(r'(?<=[。！？；])',text)
            for part in parts:
                part = part.strip()
                if not part:
                    continue
                for start in range(0,len(part),180):
                    segment = part[start:start+180]
                    segments.append(sp.encode(segment,out_type=str))
                    owners.append(text)
        translated = {text:[] for text in missing}
        for i in range(0,len(segments),32):
            results = translator.translate_batch(segments[i:i+32],beam_size=4,max_input_length=0,max_decoding_length=600)
            for owner,result in zip(owners[i:i+32],results):
                translated[owner].append(sp.decode(result.hypotheses[0]).replace('▁',' ').strip())
            if i % 160 == 0:
                print(f'Translated {min(i+32,len(segments))}/{len(segments)} segments',flush=True)
        for text,parts in translated.items():
            known[text] = ' '.join(parts)
    known.update(overrides)
    # Generated resource: kept in Git so deployments and visitors need no ML runtime.
    OUTPUT.write_text(json.dumps(dict(sorted(known.items())),ensure_ascii=False,indent=2)+'\n')
    print(f'Wrote {len(known)} translations to {OUTPUT.relative_to(ROOT)}',flush=True)

if __name__ == '__main__':
    main()
