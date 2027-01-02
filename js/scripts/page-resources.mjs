import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import languages from '../src/languages.json' with {type:'json'};

// The HTTP entry uses the same canonical files as the synchronous/offline builds.
export async function pageResources(path, styles) {
    const files = new Map(), english = new Map();
    const groups = {navigation:'common', choice:'fields', content:'fields', editor:'fields',
        grid:'grid', chart:'charts', upload:'uploads'};
    // These controls share grid vocabulary without depending on the Grid collection.
    const shared = new Set(['Cancel','Discard changes','Save','Confirm','Editing reports','Record status',
        'Errors','Changes','Close report','{#} field','Validation errors','Unsaved changes',
        'Select an entry to return to its field.','No validation errors.','No changes since the accepted snapshot.',
        'This field is not visible. Check the grid filter or whether the row still exists.']);
    const packs = {};
    for (const [name,group] of Object.entries(groups)) {
        const file = name+'-messages.json';
        const data = JSON.parse(await readFile(path('src/components/'+file),'utf8'));
        const base = {};
        for (const [key,translations] of Object.entries(data)) {
            base[key] = {};
            const subset = name === 'grid' && shared.has(key) ? 'common' : group;
            for (const [variant,text] of Object.entries(translations)) {
                const lang = variant.split('_')[0];
                if (!Object.hasOwn(languages,lang)) throw Error('Unknown language '+lang);
                if (lang === 'en') base[key][variant] = text;
                else {
                    const pack = packs[subset+'-'+lang+'.json'] ??= {};
                    ((pack[name] ??= {})[key] ??= {})[variant] = text;
                }
            }
        }
        english.set(file, JSON.stringify(base));
    }
    for (const [file,pack] of Object.entries(packs)) files.set(file,JSON.stringify(pack));
    const declarations = [];
    for (const [key,value] of Object.entries(styles)) {
        if (key.endsWith('Styles')) {
            for (const [name,css] of Object.entries(value)) if (css) files.set(key+'-'+name+'.css',css);
            declarations.push([key,Object.fromEntries(Object.keys(value).map(name=>[name,'']))]);
        } else declarations.push([key,value]);
    }
    const digest = createHash('sha256').update(JSON.stringify([...files])).digest('hex').slice(0,20);
    const directory = 'runtime/'+digest+'/';
    for (const root of ['themes/', '../src/gramlot/resources/themes/']) {
        const target = path(root+directory);
        await mkdir(target,{recursive:true});
        for (const [file,text] of files) await writeFile(join(target,file),text);
    }
    return {name:'page-resources',setup(builder) {
        builder.onLoad({filter:/[/\\](phosphor-icon-weights|icons)\.json$/}, ({path}) =>
            /phosphor-icon-weights\.json$|gramlot-index[/\\]icons\.json$/.test(path) ? {loader:'json',contents:'{}'} : undefined);
        builder.onLoad({filter:/[/\\]components[/\\][a-z]+-messages\.json$/}, ({path}) =>
            ({loader:'json',contents:english.get(basename(path))}));
        builder.onLoad({filter:/[/\\]index-page-styles\.js$/}, () => ({
            contents:declarations.map(([name,value])=>'export const '+name+'='+JSON.stringify(value)+';').join('\n')
        }));
        builder.onLoad({filter:/[/\\]resource-root\.js$/}, () => ({
            contents:'export const resourceRoot='+JSON.stringify(directory)+';'
        }));
    }};
}
