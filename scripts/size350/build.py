"""Save esbuild accounting for the same minified output, without rebuilding."""
from pathlib import Path
p = Path("js/scripts/build-runtime.mjs")
s = p.read_text()
old = "await build({...runtimeOptions['gramlot.min.js'], outfile: path('dist/gramlot.min.js')});"
assert s.count(old) == 1
p.write_text(s.replace(old, """const measured = await build({...runtimeOptions['gramlot.min.js'], metafile:true, outfile: path('dist/gramlot.min.js')});
await writeFile(path('../result/meta.json'), JSON.stringify(measured.metafile.outputs));"""))
s = p.read_text().replace('metafile:true, outfile:', "metafile:true, sourcemap:'external', outfile:")
p.write_text(s.replace("JSON.stringify(measured.metafile.outputs));", """JSON.stringify(measured.metafile.outputs));
await writeFile(path('../result/graph.json'), JSON.stringify(measured.metafile.inputs));
await writeFile(path('../result/raw.json'), JSON.stringify(hosted.metafile.outputs));"""))
