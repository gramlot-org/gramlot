"""Save esbuild accounting for the same minified output, without rebuilding."""
from pathlib import Path
p = Path("js/scripts/build-runtime.mjs")
s = p.read_text()
old = "await build({...runtimeOptions['gramlot.min.js'], outfile: path('dist/gramlot.min.js')});"
assert s.count(old) == 1
p.write_text(s.replace(old, """const measured = await build({...runtimeOptions['gramlot.min.js'], metafile:true, outfile: path('dist/gramlot.min.js')});
await writeFile(path('../result/meta.json'), JSON.stringify(measured.metafile.outputs));"""))
