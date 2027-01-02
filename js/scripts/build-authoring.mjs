/** Build optional authoring assets outside the application module graph. */
import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {sharedModules} from '../src/shared-modules.js';
import notes from '../src/components/catalog-notes.json' with {type:'json'};

const root = fileURLToPath(new URL('../',import.meta.url));
const src = resolve(root,'src');
const out = resolve(root,'dist/authoring');
const docs = resolve(root,'../docs/public');
const guides = new Map();
for (const file of (await readdir(docs)).sort()) {
    if (!/^[45]\d\d-.*\.md$/.test(file)) continue;
    const markdown = await readFile(resolve(docs,file),'utf8');
    for (const section of markdown.split(/^<a id="gc-\d+-\d+"><\/a>/m)) {
        const heading = /^### `(\w+)`$/m.exec(section);
        if (!heading || !section.includes('Collection: **')) continue;
        const name = heading[1];
        if (guides.has(name)) throw new Error('Duplicate component guide for '+name);
        guides.set(name,section.slice(heading.index).trim());
    }
}

await rm(out,{recursive:true,force:true});
const index = {};
for (const file of await readdir(resolve(root,'authoring'))) {
    if (!file.endsWith('.js')) continue;
    const collection = file.slice(0,-3);
    const {default: entries} = await import('../authoring/'+file);
    const folder = resolve(out,'v1',collection);
    await mkdir(folder,{recursive:true});
    index[collection] = Object.keys(entries);
    for (const [name,item] of Object.entries(entries)) {
        const doc = item.doc ?? notes.components[name];
        const guide = guides.get(name);
        if (!doc || !guide) throw new Error('Missing component guide for '+name);
        const examples = item.examples.map(({title,build}) => ({title,source:build.toString()}));
        const record = {schema:1,collection,name,doc,guide,examples};
        await writeFile(resolve(folder,name+'.json'),JSON.stringify(record));
        const methods = examples.map(({source}) => '({'+source+'}).build').join(',\n');
        const imports = /\bnew Bag\b/.test(methods) ? "import {Bag} from '@gramlot/gramlot';\n" : '';
        await writeFile(resolve(folder,name+'.js'),imports+'export default [\n'+methods+'\n];\n');
    }
}

// Use the host's Bag, theme and other shared modules, just like a declared collection.
await build({
    entryPoints:[resolve(src,'components/authoring/panel.js')],
    outfile:resolve(out,'catalog.js'),bundle:true,minify:true,format:'esm',target:'esnext',
    external:['@gramlot/gramlot'],
    plugins:[{name:'catalog',setup(builder) {
        builder.onResolve({filter:/^\.\/index\.json$/},() => ({path:'index',namespace:'catalog'}));
        builder.onLoad({filter:/.*/,namespace:'catalog'},() => ({loader:'json',contents:JSON.stringify({components:index,sections:notes.collections})}));
        builder.onResolve({filter:/.*/},({path,resolveDir}) => {
            const key = path.startsWith('.') ? './'+relative(src,resolve(resolveDir,path)).split(sep).join('/') : path;
            if (Object.hasOwn(sharedModules,key)) return {path:key,namespace:'shared'};
        });
        builder.onLoad({filter:/.*/,namespace:'shared'},({path}) => {
            const names = Object.keys(sharedModules[path]).filter(name => name !== 'default');
            return {contents:`import {sharedModules} from '@gramlot/gramlot';
                export const {${names}} = sharedModules[${JSON.stringify(path)}];`};
        });
    }}]
});
await cp(resolve(src,'components/catalog.css'),resolve(out,'catalog.css'));
