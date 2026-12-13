import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

config = json.loads(Path('wrangler.jsonc').read_text())
if config.get('name') != 'govee-net-lights-gif-maker':
    raise SystemExit('Wrangler must target govee-net-lights-gif-maker.')

assets = Path(config['assets']['directory']).resolve()
if assets != Path('dist').resolve():
    raise SystemExit('Wrangler must publish dist/.')

class AssetCheck(HTMLParser):
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        reference = (attrs.get('src') if tag == 'script' else
                     attrs.get('href') if tag == 'link' else None)
        if not reference:
            return
        url = urlsplit(reference)
        if url.scheme or url.netloc or not url.path:
            return
        target = (assets / unquote(url.path).lstrip('/')).resolve()
        if not target.is_relative_to(assets) or not target.is_file():
            raise SystemExit(f'Missing or unpublished asset: {reference}')

AssetCheck().feed((assets / 'index.html').read_text(encoding='utf-8'))
