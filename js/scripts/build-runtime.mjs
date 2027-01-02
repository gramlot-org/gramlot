/** Build installed browser entry points and preserve their dependency notices. */
import {generate} from '@gramlot/builder/generate';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import './ant-theme.mjs';
import './language-names.mjs';
import {generate as generateColors} from '@ant-design/colors';
import {showcaseThemes} from '../src/showcase-themes.js';
import {buttonOpacity,stateSheet} from '../src/theme-states.js';
import {antColors, paletteStylesheet, surfaceVariables, antPalettes} from '../src/ant-palette.js';
import {typstInputs} from './build-typst.mjs';
import {build} from 'esbuild';
import {mkdir, copyFile, cp, readFile, readdir, writeFile, rm} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {moduleDoc} from './bundle-banner.mjs';
import {runtimeOptions} from './runtime-options.mjs';
import {libraries} from '../src/libraries.js';
import {pageLoadingStyle, loadingThemeScript, themeBackgroundStyle} from '../src/page-loading.js';

/** The grammar document of a JSONL grammar: the header line, then one declaration per line. */
function grammarDocument(data) {
    const lines = data.split('\n').filter(line => line);
    const document = {...JSON.parse(lines[0]), abstracts:{}, elements:{}};
    for (const line of lines.slice(1)) {
        const record = JSON.parse(line);
        if ('abstract' in record) document.abstracts[record.abstract] = record.declaration;
        else document.elements[record.element] = record.declaration;
    }
    return document;
}
const root = new URL('../', import.meta.url);
const path = value => fileURLToPath(new URL(value, root));
const base = await readFile(path('../themes/gramlot-base/theme.css'), 'utf8');
const themeTokens = base.slice(base.indexOf('@layer gramlot.tokens {'), base.indexOf('@layer gramlot.base {'));
// Appearance overlays never load a standalone profile's sizing or palette.
const appearanceStyles = {base:''};
for (const name of ['tonal', 'outlined', 'elevated']) {
    appearanceStyles[name] = await readFile(path(`../themes/appearances/${name}.css`), 'utf8');
}
const paletteStyles = {default:''};
for (const name of Object.keys(antPalettes)) {
    if (name === 'default') continue;
    paletteStyles[name] = await readFile(path(`../themes/palettes/${name}.css`), 'utf8');
}
const showcaseStyles = {};
for (const [name,{palette,states}] of Object.entries(showcaseThemes)) {
    const light = antColors(generateColors,palette,false,palette.light,buttonOpacity(states));
    const dark = antColors(generateColors,palette,true,palette.dark,buttonOpacity(states));
    Object.assign(light,surfaceVariables(light,palette,'light'));
    Object.assign(dark,surfaceVariables(dark,palette,'dark'));
    showcaseStyles[name] = paletteStylesheet(light,dark) + stateSheet(states);
}
const themeProfiles = {base:{css:'', variants:Object.keys(appearanceStyles)}};
await writeFile(path('src/index-page-styles.js'), '// Generated from canonical themes; edit themes/, not this file.\nexport const themeTokens = ' + JSON.stringify(themeTokens) + ';\nexport const appearanceStyles = ' + JSON.stringify(appearanceStyles) + ';\nexport const paletteStyles = ' + JSON.stringify(paletteStyles) + ';\nexport const showcaseStyles = ' + JSON.stringify(showcaseStyles) + ';\nexport const themeProfiles = ' + JSON.stringify(themeProfiles) + ';\n');
// The starting HTML of a page declares the theme mode and the theme background (issue #126): the surface colour
// of the light block and of the forced dark block of each core theme. A theme without them gets no style.
const surface = (sheet, block) => {
    const start = sheet.indexOf(block);
    return start < 0 ? null : /--gramlot-color-bg-container:\s*([^;]+);/.exec(sheet.slice(start))?.[1] ?? null;
};
const themeBackgroundStyles = {};
for (const name of (await readdir(path('../themes/'))).sort()) {
    let sheet;
    try { sheet = await readFile(path(`../themes/${name}/theme.css`), 'utf8'); }
    catch (error) { if (['ENOENT', 'ENOTDIR'].includes(error.code)) continue; throw error; }
    const light = surface(sheet, ':root, [data-theme="light"] {'), dark = surface(sheet, ':root[data-theme="dark"]');
    if (light && dark) themeBackgroundStyles[name] = themeBackgroundStyle(light, dark);
}
await writeFile(path('src/server/theme-backgrounds.js'), '// Generated from canonical themes; edit themes/, not this file.\n' +
    'export const themeBackgroundStyles = ' + JSON.stringify(themeBackgroundStyles, null, 4) + ';\n');
await writeFile(path('../src/gramlot/server/page_loading_styles.json'),
    JSON.stringify({pageLoadingStyle, loadingThemeScript, themeBackgroundStyles}, null, 2) + '\n');
await mkdir(path('dist/'), {recursive: true});
// Build both authoring registries from the Phosphor drawings of the base names (gramlot-org/gramlot#298):
// a page without a theme root embeds them, and its Weight setting embeds their thin, light and bold drawings.
const phosphor = path('../themes/gramlot-index/phosphor/');
const groups = JSON.parse(await readFile(resolve(phosphor, 'base-groups.json'), 'utf8'));
const baseNames = Object.values(groups).flat().sort();
const icons = {}, iconWeights = {};
const svgAsset = async file => 'data:image/svg+xml;base64,' + (await readFile(resolve(phosphor, file))).toString('base64');
for (const name of baseNames) {
    icons[name] = await svgAsset(name + '.svg');
    iconWeights[name] = {};
    for (const weight of ['thin', 'light', 'bold']) iconWeights[name][weight] = await svgAsset(`weights/${name}-${weight}.svg`);
}
await writeFile(path('../src/gramlot/page/index_icons.json'), JSON.stringify(icons, null, 2) + '\n');
await writeFile(path('src/phosphor-icon-weights.json'), JSON.stringify(iconWeights, null, 2) + '\n');
await writeFile(path('../src/gramlot/page/base_icon_names.json'), JSON.stringify(baseNames, null, 2) + '\n');
const iconKeys = baseNames.map(key => "    | '" + key + "'").join('\n');
await writeFile(path('src/server/toolbar-icon-name.d.ts'), '// Generated from the Gramlot base icon vocabulary.\nexport type ToolbarIconName =\n' + iconKeys + ';\n');
// The prepared grammar of the standard collections is written after the collections; until then the runtime
// sources read null and load each collection on its own (the generator imports them in Node).
await writeFile(path('dist/standard-grammar.js'), '// Generated by the build; do not edit.\nexport const standardGrammar = null;\n');
for (const name of ['LICENSE', 'NOTICE']) await copyFile(path(`../${name}`), path(name));
await mkdir(path('dist/resources/localization'), {recursive:true});
await cp(path('../src/gramlot/resources/localization/localization.jsonl'), path('dist/resources/localization/localization.jsonl'));

// Theme and identity files ship in the npm package (js/) and in the wheel (resources/).
const shipped = ['themes', 'assets/branding/gramlot-logo.svg', 'assets/branding/gramlot-logo-dark.svg',
    'assets/branding/app-icon.png', 'assets/branding/gramlot-mark.png', 'assets/branding/gramlot-mark-dark.png', 'assets/branding/svg'];
for (const target of ['', '../src/gramlot/resources/']) {
    for (const folder of ['themes', 'assets']) await rm(path(`${target}${folder}`), {recursive: true, force: true});
    for (const name of shipped) {
        await mkdir(dirname(path(`${target}${name}`)), {recursive: true});
        await cp(path(`../${name}`), path(`${target}${name}`), {recursive: true});
    }
    const hostedIcons = path(`${target}themes/gramlot-index/icons`);
    await mkdir(hostedIcons, {recursive:true});
    for (const file of [...baseNames.map(name => name + '.svg'), 'LICENSE']) {
        await copyFile(path('../themes/gramlot-index/phosphor/' + file), resolve(hostedIcons, file));
    }
    await copyFile(path('../src/gramlot/page/index_icons.json'), path(`${target}themes/gramlot-index/icons.json`));
}
// Component modules import the generated icon catalogue. Load them after staging the themes.
await import('./export-components.mjs');
const {bundledCollections} = await import('../src/bundled-collections.js');
const {GramlotBuilder} = await import('../src/builder/gramlot-builder.js');
const {writeCatalogStyles} = await import('./catalog-widget-styles.mjs');
const {default:buttons} = await import('../src/components/buttons.js');
const {default:typst} = await import('../src/components/typst.js');
const {default:barcodes} = await import('../src/components/barcodes.js');
await writeCatalogStyles([buttons,...bundledCollections,typst,barcodes],path('src/components/catalog-widget-styles.json'));
// Page-side optional agent is independent of the application runtime bundle.
await build({entryPoints: [path('../tools/gramlot-tools-inspector/src/inspector-agent.js')],
    outfile: path('tools/inspector-agent.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'es2022'});
// Optional inspector artifact: shipped separately, never imported by the runtime entry.
await build({entryPoints: [path('../tools/gramlot-tools-inspector/src/gramlot-tools-inspector.js')],
    outfile: path('tools/gramlot-tools-inspector.js'), bundle: true, format: 'esm',
    target: 'es2022', external: ['@gramlot/gramlot', '@gramlot/collections/layout', '@gramlot/collections/tree'], loader: {'.css': 'text'}});
// Both distributions ship the same prepared collection artifacts and fingerprint.
const staging = await mkdtemp(join(tmpdir(),'gramlot-core-collections-'));
try {
    const standardNames = JSON.parse(await readFile(path('../src/gramlot/collections/standard.json'), 'utf8'));
    // Collections outside the standard set (gramlot-org/gramlot#84): a page declares them in Page.gramlots.
    const declaredNames = JSON.parse(await readFile(path('../src/gramlot/collections/declared.json'), 'utf8'));
    const names = [...standardNames, ...declaredNames, 'selection_trial'];
    const config = {output:'../src', collections:names.map(name=>({
        entry:name === 'selection_trial' ? './src/experiments/selection-trial.js' : `./src/components/${name}.js`,pythonPackage:`gramlot.collections.${name}`}))};
    const result = await generate({protocolVersion:1,operation:'build',
        configPath:path('gramlot.build.json'),projectRoot:path(''),stagingDirectory:staging,config,externals:[]});
    const standardDescriptors = [], declaredDescriptors = [];
    await rm(path('dist/collections'),{recursive:true,force:true});await mkdir(path('dist/collections'),{recursive:true});
    for (const record of result.collections) {
        const prepared = join(staging,...record.pythonPackage.split('.'));
        const python = path(`../src/gramlot/collections/${record.name}`);
        const javascript = path(`dist/components/${record.name}`);
        // Generated artifact directories must not retain files from an older inventory.
        await rm(python,{recursive:true,force:true});await rm(javascript,{recursive:true,force:true});
        await mkdir(python,{recursive:true});await mkdir(javascript,{recursive:true});
        await cp(prepared,python,{recursive:true});
        await cp(prepared,javascript,{recursive:true});
        if (!standardNames.includes(record.name) && !declaredNames.includes(record.name)) continue;
        const url = `/gramlot/collections/${encodeURIComponent(record.name)}/${record.buildId.slice(7)}/`;
        const descriptor = {name:record.name,
            grammar:grammarDocument(await readFile(join(prepared,record.grammar),'utf8')),
            buildId:record.buildId, module:url+record.module, dependencies:record.dependencies,
            css:record.css.map(file=>url+file),
            // The local copy of each library the collection loads on first use (GC-325 §160).
            libraries:Object.fromEntries(record.files.map(file=>/^assets\/libraries\/([A-Za-z]\w*)\.js$/.exec(file))
                .filter(Boolean).map(([file,name])=>[name,url+file]))};
        if (standardNames.includes(record.name)) { standardDescriptors.push(descriptor); continue; }
        declaredDescriptors.push(descriptor);
        // The JavaScript counterpart of the Python descriptor gramlot.collections.<name>.mygramlot: the same object
        // as the entry of declaredCollections, which the hosts read through collectionAssets().
        await writeFile(path(`dist/collections/${record.name}.js`), '// Generated from the shipped collection inventory; do not edit.\n' +
            `import {declaredCollections} from '../declared-collections.js';\nexport default declaredCollections.find(collection => collection.name === ${JSON.stringify(record.name)});\n`);
    }
    // The runtime bundle carries every standard collection (bundled-collections.js).
    const bundledNames = bundledCollections.map(collection => collection.name).sort();
    if (JSON.stringify(bundledNames) !== JSON.stringify([...standardNames].sort())) {
        throw new Error(`bundledCollections ${bundledNames} differ from standard.json ${standardNames}`);
    }
    await writeFile(path('dist/standard-collections.js'), '// Generated from the shipped collection inventory; do not edit.\nexport const standardCollections = '+JSON.stringify(standardDescriptors)+';\n');
    await writeFile(path('dist/declared-collections.js'), '// Generated from the shipped collection inventory; do not edit.\nexport const declaredCollections = '+JSON.stringify(declaredDescriptors)+';\n');
    // The grammar of the standard collections composed once, in the order of the collection graph of the
    // servers: a page loads it in one step instead of composing the grammar of each collection (GC-325 §165).
    // The server module reads dist/standard-collections.js and dist/declared-collections.js, written just above.
    const {GramlotServer} = await import('../src/server/gramlot-server.js');
    const order = new GramlotServer().collections.map(collection => collection.name);
    const byName = new Map(bundledCollections.map(collection => [collection.name, collection]));
    const prepared = new GramlotBuilder(null, {collections: order.map(name => byName.get(name))});
    await writeFile(path('dist/standard-grammar.js'), '// Generated by the build; do not edit.\n' +
        '/** The grammar of the standard collections, composed in the order `collections`. */\n' +
        // A JSON text read by JSON.parse starts faster than an object literal of the same size.
        'export const standardGrammar = JSON.parse(' + JSON.stringify(JSON.stringify({collections: order,
            document: prepared._collection.toDocument()})) + ');\n');
} finally { await rm(staging,{recursive:true,force:true}); }
// The runtime is built after the collections, from the same sources.
const hosted = await build({...runtimeOptions['gramlot.js'], outfile: path('dist/gramlot.js')});
const markdown = await build({absWorkingDir:path(''), entryPoints:[path('src/markdown.js')], outfile:path('dist/gramlot-markdown.js'),
    bundle:true, minify:true, format:'esm', platform:'browser', target:'es2022', legalComments:'inline', metafile:true});
// Static HTML loads this self-contained entry instead of a page bootstrap.
await build({...runtimeOptions['gramlot-embed.js'], outfile:path('dist/gramlot-embed.js')});

// The minified runtime is served in deploy and in development without GRAMLOT_DEV=DEBUG.
await build({...runtimeOptions['gramlot.min.js'], outfile: path('dist/gramlot.min.js')});
await writeFile(path('dist/gramlot.d.ts'), `${moduleDoc}\nexport * from '../src/index.d.ts';\n`);
// Standalone startup and Worker integration now belong to gramlot-serverless.
await rm(path('dist/standalone.js'), {force: true});
await rm(path('../src/gramlot/resources/standalone.js'), {force: true});
Object.assign(hosted.metafile.inputs, typstInputs);
Object.assign(hosted.metafile.inputs, markdown.metafile.inputs);
const packages = new Map();
for (const input of new Set(Object.keys(hosted.metafile.inputs))) {
    let directory = dirname(resolve(runtimeOptions['gramlot.js'].absWorkingDir, input));
    while (directory !== dirname(directory)) {
        let metadata;
        try { metadata = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8')); }
        catch { directory = dirname(directory); continue; }
        // Module-format markers (for example entities/lib/esm/package.json)
        // are not package identities and do not own the dependency license.
        if (!metadata.name) { directory = dirname(directory); continue; }
        // A package may also carry a manifest in its JS subdirectory. Use the
        // outer package root when both manifests identify the same package, so
        // its LICENSE and NOTICE remain attached to the bundled source.
        let packageRoot = directory;
        while (packageRoot !== dirname(packageRoot)) {
            const parent = dirname(packageRoot);
            let parentMetadata;
            try { parentMetadata = JSON.parse(await readFile(resolve(parent, 'package.json'), 'utf8')); }
            catch { break; }
            if (parentMetadata.name !== metadata.name) break;
            packageRoot = parent;
            metadata = parentMetadata;
        }
        packages.set(packageRoot, {name: metadata.name ?? packageRoot, license: metadata.license});
        break;
    }
}
packages.delete(resolve(path('')));
packages.set(path('../'), {name: 'Gramlot', license: 'Apache-2.0'});
const notices = [];
for (const [directory, {name, license}] of packages) {
    const names = (await readdir(directory)).filter(name => /^(licen[cs]e|notice|copying)([.-].*)?$/i.test(name)).sort();
    const text = names.length
        ? (await Promise.all(names.map(name => readFile(resolve(directory, name), 'utf8')))).join('\n\n')
        : `Package metadata declares license: ${license ?? 'unspecified'}. No LICENSE/NOTICE file is included in the installed package.`;
    notices.push({name, text});
}
notices.sort((a, b) => a.name.localeCompare(b.name));
await writeFile(path('dist/runtime-notices.json'), JSON.stringify(notices, null, 2) + '\n');
await mkdir(path('../build/assets/'), {recursive: true});
await copyFile(path('dist/gramlot.js'), path('../build/assets/gramlot.js'));
await mkdir(path('../src/gramlot/resources/'), {recursive: true});
// The Python server reads the manifest of third-party libraries from the same data (GC-325 §160).
await writeFile(path('dist/libraries.json'), JSON.stringify(libraries, null, 2) + '\n');
for (const name of ['gramlot.js', 'gramlot.min.js', 'gramlot-embed.js', 'gramlot-markdown.js', 'runtime-notices.json', 'libraries.json']) {
    await copyFile(path(`dist/${name}`), path(`../src/gramlot/resources/${name}`));
}
// The Python server serves the optional inspector for `gramlot.dev.openInspector` (amendment 11.124).
await copyFile(path('tools/gramlot-tools-inspector.js'), path('../src/gramlot/resources/gramlot-tools-inspector.js'));

await import('./build-authoring.mjs');
const authoring = path('../src/gramlot/resources/authoring');
await rm(authoring,{recursive:true,force:true});
await cp(path('dist/authoring'),authoring,{recursive:true});
