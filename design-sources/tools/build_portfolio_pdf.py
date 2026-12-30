"""Build the portfolio PDF from design-sources/pdf/portfolio.html.

    python3 design-sources/tools/build_portfolio_pdf.py [output.pdf]

Images are resized to a temporary folder first (JPEG, 1600px wide at most) so the PDF stays small enough for job
application forms, then the page is printed with headless Chrome. Pages are 1440 x 900 CSS px (set by @page).
Default output: assets/Irene_Porro_Portfolio.pdf. Needs Pillow and Google Chrome; fonts load from Google Fonts.
"""
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'design-sources', 'pdf', 'portfolio.html')
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'Irene_Porro_Portfolio.pdf')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
MAX_W, MAX_H, QUALITY = 1600, 1500, 84


def shrink(rel, tmp):
    src = os.path.join(ROOT, rel)
    dst = os.path.join(tmp, re.sub(r'[^a-z0-9]+', '-', rel.lower()).strip('-') + '.jpg')
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGB', im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert('RGB')
    im.thumbnail((MAX_W, MAX_H), Image.LANCZOS)
    im.save(dst, 'JPEG', quality=QUALITY, optimize=True, progressive=True)
    return dst


def main():
    html = open(SRC, encoding='utf-8').read()
    with tempfile.TemporaryDirectory() as tmp:
        cache = {}

        def swap(m):
            rel = m.group(1)
            if rel not in cache:
                cache[rel] = shrink(rel, tmp)
            return f'src="file://{cache[rel]}"'

        html = re.sub(r'src="\.\./\.\./(assets/[^"]+)"', swap, html)
        page = os.path.join(tmp, 'portfolio.html')
        open(page, 'w', encoding='utf-8').write(html)
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-pdf-header-footer',
                        '--allow-file-access-from-files', '--virtual-time-budget=20000',
                        f'--print-to-pdf={OUT}', f'file://{page}'], check=True, capture_output=True)
    print(f'{OUT}  {os.path.getsize(OUT) / 1e6:.1f} MB  ({len(cache)} images)')


if __name__ == '__main__':
    main()
