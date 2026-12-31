"""Bundle the classroom demo into one offline HTML file."""
import json
from pathlib import Path
from routing import load

root = Path(__file__).parent
web = root / 'web'
campus, model = load()
data = json.dumps(dict(**campus, rows=model['rows'])).replace('<', r'\u003c')
app = (web/'app.js').read_text('utf8')
app = app[:app.index('async function get(')] + app[app.index('// BEGIN SHARED UI'):]
app = app.replace('Start app.py and open the address printed in the terminal.', 'Reload the page.')
script = 'const dataset = ' + data + ';\n' + (web/'offline.js').read_text('utf8') + '\n' + app
html = (web/'index.html').read_text('utf8')
html = html.replace('<link rel="stylesheet" href="/style.css">', '<style>'+ (web/'style.css').read_text('utf8')+'</style>')
html = html.replace('<script defer src="/app.js"></script>', '')
html = html.replace('</body>', '<script>'+script+'</script></body>')
(root/'index.html').write_text(html, encoding='utf8')
