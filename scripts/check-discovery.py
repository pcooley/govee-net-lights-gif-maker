"""Check the published directory by default, or a deployed site given its URL."""
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

HOME = 'https://netlightstudio.com/'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
EXPECTED_SIGNALS = {'search': 'yes', 'ai-input': 'yes'}
site = sys.argv[1].rstrip('/') + '/' if len(sys.argv) > 1 else None


def read(name, *types):
    if not site:
        return (Path('dist') / name).read_text(encoding='utf-8')
    url = site + name
    request = Request(url, headers={'User-Agent': 'NetlightStudio-ReleaseCheck/1.0'})
    with urlopen(request, timeout=10) as response:
        mime = response.headers.get_content_type()
        if response.status != 200 or response.url != url or mime not in types:
            raise SystemExit(f'{url}: unexpected {response.status} {mime} at {response.url}')
        return response.read().decode('utf-8')


def field(line):
    """The directive name of a robots.txt line, without its value."""
    return line.split(':', 1)[0].strip().lower()


root = ElementTree.fromstring(read('sitemap.xml', 'application/xml', 'text/xml'))
entries = list(root)
if (root.tag != NS + 'urlset' or len(entries) != 1 or entries[0].tag != NS + 'url'
        or entries[0].findall(NS + 'loc') != list(entries[0])
        or [child.text for child in entries[0]] != [HOME]):
    raise SystemExit('Expected exactly one sitemap entry for the canonical homepage.')

lines = read('robots.txt', 'text/plain').splitlines()
rules = RobotFileParser()
rules.parse(lines)
statements = [line.split('#')[0].strip() for line in lines]
statements = [line for line in statements if line]
agents = [line.lower().replace(' ', '') for line in statements]
if (agents.count('user-agent:*') != 1 or rules.site_maps() != [HOME + 'sitemap.xml']
        or not rules.can_fetch('DiscoveryCheck', HOME)
        or rules.can_fetch('DiscoveryCheck', HOME + 'api/prompt-inspiration')):
    raise SystemExit('Check wildcard robots groups, homepage access, API exclusion and sitemap.')

# Content Signals appear once, inside the wildcard group, ahead of the Sitemap.
signals = [line for line in statements if field(line) == 'content-signal']
if len(signals) != 1:
    raise SystemExit(f'Expected exactly one Content-Signal directive, found {len(signals)}.')

declared = {}
for item in signals[0].split(':', 1)[1].split(','):
    name, _, value = item.partition('=')
    declared[name.strip().lower()] = value.strip().lower()
if declared != EXPECTED_SIGNALS:
    expected = ', '.join(f'{name}={value}' for name, value in EXPECTED_SIGNALS.items())
    found = ', '.join(f'{name}={value}' for name, value in declared.items()) or 'nothing'
    raise SystemExit(f'Expected Content-Signal {expected}, found {found}.')

group = agents.index('user-agent:*')
sitemap = next(index for index, line in enumerate(statements) if field(line) == 'sitemap')
if not group < statements.index(signals[0]) < sitemap:
    raise SystemExit('Place the Content-Signal directive inside the wildcard group, before the Sitemap line.')

if site:
    read('', 'text/html')
print('Verified discovery files and content signals for', site or 'dist/')
