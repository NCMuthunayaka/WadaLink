from html import escape
from pathlib import Path
import re

def inline(text):
    """Escape HTML and preserve code spans before applying bold emphasis."""
    parts = re.split(r'(`[^`]+`)', text)
    return ''.join(
        '<code>' + escape(part[1:-1]) + '</code>'
        if part.startswith('`') and part.endswith('`')
        else re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', escape(part))
        for part in parts
    )

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'audit_repo/ai_feat_status_2026-11-19.md'
src = SOURCE.read_text(encoding='utf-8').splitlines()
out = ['<!doctype html><meta charset="utf-8"><style>body{font-family:Arial;color:#131B2E;line-height:1.5;margin:42px}h1{color:#004AC6;border-bottom:3px solid #06B6D4}h2{color:#006A63;margin-top:28px}h3{color:#003EA8}table{border-collapse:collapse;width:100%;margin:12px 0 20px}td,th{border:1px solid #DDE7EE;padding:8px;text-align:left}th{background:#004AC6;color:white}li{margin:4px}code{background:#F1F6FA;padding:2px 5px}</style>']
list_open = table_open = False
out[0] = out[0].replace(
    '<!doctype html><meta charset="utf-8">',
    '<!doctype html><html lang="en"><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width, initial-scale=1">'
    '<title>WadaLink AI Features Audit Report</title>',
) + '</head><body><main>'
code_open = False
list_tag = 'ul'
for line in src:
    if line.startswith('```'):
        if code_open:
            out.append('</code></pre>')
        else:
            if list_open: out.append('</'+list_tag+'>'); list_open=False
            if table_open: out.append('</table>'); table_open=False
            out.append('<pre><code>')
        code_open = not code_open
        continue
    if code_open:
        out.append(escape(line) + '\n')
        continue
    ordered = re.match(r'^\d+\. (.*)$', line)
    next_list = 'ul' if line.startswith('- ') else 'ol' if ordered else None
    if list_open and next_list != list_tag:
        out.append('</'+list_tag+'>'); list_open=False
    if table_open and not line.startswith('|'):
        out.append('</table>'); table_open=False
    if not line.strip():
        if list_open: out.append('</'+list_tag+'>'); list_open=False
        if table_open: out.append('</table>'); table_open=False
        continue
    if line.startswith('# '): out.append('<h1>'+inline(line[2:])+'</h1>'); continue
    if line.startswith('## '): out.append('<h2>'+inline(line[3:])+'</h2>'); continue
    if line.startswith('### '): out.append('<h3>'+inline(line[4:])+'</h3>'); continue
    if next_list:
        list_tag = next_list
        if not list_open: out.append('<'+list_tag+'>'); list_open=True
        out.append('<li>'+inline(ordered[1] if ordered else line[2:])+'</li>'); continue
    if line.startswith('|'):
        if re.fullmatch(r'\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?', line): continue
        cell_tag = 'td' if table_open else 'th'
        if not table_open: out.append('<table>'); table_open=True
        cells=[inline(x.strip()) for x in line.strip('|').split('|')]
        out.append('<tr>'+''.join('<'+cell_tag+'>'+x+'</'+cell_tag+'>' for x in cells)+'</tr>'); continue
    text=inline(line)
    out.append('<p>'+text+'</p>')
if code_open: out.append('</code></pre>')
if list_open: out.append('</'+list_tag+'>')
if table_open: out.append('</table>')
out.append('</main></body></html>')
SOURCE.with_suffix('.html').write_text(''.join(out), encoding='utf-8')
