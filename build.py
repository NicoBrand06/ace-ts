# Makes the Vercel site's index.html from the Claude page (study-tool/index.html) plus shim.js.
import pathlib
root = pathlib.Path(__file__).resolve().parent
src = (root / 'claude-page' / 'index.html').read_text()
marker = '<script>\n{\nconst $='
assert marker in src
out = src.replace(marker, '<script src="/shim.js"></script>\n' + marker, 1)
out = out.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Ccircle cx=%2232%22 cy=%2232%22 r=%2230%22 fill=%22%23ff6a3d%22/%3E%3Ctext x=%2232%22 y=%2243%22 text-anchor=%22middle%22 font-family=%22Arial%22 font-weight=%22bold%22 font-size=%2228%22 fill=%22white%22%3EA+%3C/text%3E%3C/svg%3E">', 1)
i = out.rindex('</body>'); out = out[:i] + '<script defer src="/_vercel/insights/script.js"></script>\n' + out[i:]  # Vercel Web Analytics (turn on in the dashboard)
(root / 'index.html').write_text(out)
print('built', len(out))
