#!/usr/bin/env python3
"""Notify IndexNow of canonical public pages after deployment; dry run by default."""
import argparse
import ipaddress
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--submit',action='store_true',help='Send to IndexNow; run only after production deployment succeeds')
    parser.add_argument('--resolve-ip',type=ipaddress.IPv4Address,help='Optional temporary production IPv4 override when local DNS is unavailable; TLS verification stays enabled')
    args = parser.parse_args()
    keys=[p for p in (ROOT/'source').glob('*.txt') if re.fullmatch(r'[a-zA-Z0-9-]{8,128}',p.stem) and p.read_text().strip()==p.stem]
    if len(keys)!=1:
        raise ValueError('Expected one existing IndexNow ownership key in source/')
    key=keys[0].stem
    groups={}
    for name in ['sitemap.xml','academic-sitemap.xml']:
        tree=ET.parse(ROOT/'public'/name)
        for element in tree.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
            url=element.text
            host=urlparse(url).netloc
            if host not in ['www.econfinny.com','blog.econfinny.com']:
                raise ValueError('Only canonical production hosts may be submitted')
            groups.setdefault(host,[]).append(url)
    for host,urls in groups.items():
        urls=sorted(set(urls))
        print(f'{host}: {len(urls)} canonical URLs',flush=True)
        if not args.submit:
            continue
        key_url=f'https://{host}/{key}.txt'
        resolver=['--resolve',f'{host}:443:{args.resolve_ip}'] if args.resolve_ip else []
        verification=subprocess.run(['curl','-fsS',*resolver,'--max-time','25',key_url],capture_output=True,text=True)
        if verification.returncode:
            raise SystemExit('Cannot read published ownership file. Check deployment/local DNS; --resolve-ip can override DNS for this request without changing system settings.')
        if verification.stdout.strip()!=key:
            raise ValueError('Published ownership key does not match; deploy first')
        payload={'host':host,'key':key,'keyLocation':key_url,'urlList':urls}
        response=subprocess.run(['curl','-sS','--max-time','30','--request','POST','--header','Content-Type: application/json; charset=utf-8','--data-binary','@-','--write-out','\n%{http_code}','https://api.indexnow.org/indexnow'],input=json.dumps(payload),capture_output=True,text=True,check=True)
        body,code=response.stdout.rsplit('\n',1)
        print(f'IndexNow HTTP {code}',flush=True)
        if code not in ['200','202']:
            raise RuntimeError(body[:500] or 'Submission rejected')
    if not args.submit:
        print('Dry run. Add --submit after production is live; acceptance does not guarantee indexing.')

if __name__=='__main__':
    main()
