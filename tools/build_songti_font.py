"""Optional font maintenance, not a deployment dependency.
Download NotoSerifSC[wght].ttf from google/fonts/ofl/notoserifsc, then run:
uv run --with 'fonttools[woff]' python tools/build_songti_font.py /path/to/font.ttf
Retain fonts/OFL.txt when redistributing the resulting WOFF2.
"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.subset import Options, Subsetter

root=Path(__file__).resolve().parents[1]
characters=set(range(0x2000,0x3100)) | set(range(0xFF00,0xFFF0))
for lead in range(0xA1,0xFF):
    for trail in range(0xA1,0xFF):
        try: characters.update(map(ord,bytes([lead,trail]).decode('gb2312')))
        except UnicodeDecodeError: pass
for folder in ['source','themes/luka']:
    for path in (root/folder).rglob('*'):
        if path.suffix in ['.md','.yml','.json','.ejs','.js'] and path.is_file():
            characters.update(ord(c) for c in path.read_text() if 0x2000<=ord(c)<=0xFFFF)
font=TTFont(sys.argv[1])
instantiateVariableFont(font,{'wght':400},inplace=True)
available=set(font.getBestCmap())
options=Options(); options.flavor='woff2'
subsetter=Subsetter(options=options)
subsetter.populate(unicodes=characters & available)
subsetter.subset(font)
font.flavor='woff2'
output=root/'themes/luka/source/fonts/noto-serif-sc-regular.woff2'
font.save(output)
assert characters & available <= set(TTFont(output).getBestCmap())
print(f'{len(font.getBestCmap())} glyphs; {output.stat().st_size/1024/1024:.2f} MiB WOFF2')
