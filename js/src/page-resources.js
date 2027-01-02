import {resourceRoot} from './resource-root.js';
import {themeDirectory} from './theme.js';
import {appearanceStyles,paletteStyles,showcaseStyles} from './index-page-styles.js';
import languages from './languages.json' with {type:'json'};
import navigation from './components/navigation-messages.json' with {type:'json'};
import grid from './components/grid-messages.json' with {type:'json'};
import choice from './components/choice-messages.json' with {type:'json'};
import content from './components/content-messages.json' with {type:'json'};
import editor from './components/editor-messages.json' with {type:'json'};
import chart from './components/chart-messages.json' with {type:'json'};
import upload from './components/upload-messages.json' with {type:'json'};

const dictionaries = {navigation,grid,choice,content,editor,chart,upload};
const requests = new Map();
function read(doc,file,install) {
    const url = new URL(themeDirectory(doc)+resourceRoot+file,doc.baseURI).href;
    if (!requests.has(url)) {
        const request = fetch(url).then(response => {
            if (!response.ok) throw Error(file+' returned '+response.status);
            return install(response);
        });
        requests.set(url,request);
        request.catch(()=>requests.delete(url));
    }
    return requests.get(url);
}

export function prepareMessages(doc,names) {
    const lang = doc.documentElement.lang;
    if (!resourceRoot || lang === 'en' || !Object.hasOwn(languages,lang)) return;
    const groups = new Set(['common']);
    for (const name of names) {
        if (['inputs','editors','grid','systools','grouplets','typst'].includes(name)) groups.add('fields');
        if (['grid','charts','uploads'].includes(name)) groups.add(name);
    }
    return Promise.all([...groups].map(group=>read(doc,group+'-'+lang+'.json',async response=>{
        const pack = await response.json();
        for (const [name,labels] of Object.entries(pack)) {
            for (const [key,variants] of Object.entries(labels)) Object.assign(dictionaries[name][key],variants);
        }
    })));
}

export function prepareStyles(doc,values) {
    if (!resourceRoot) return;
    const pending = [];
    function ensure(group,styles,name) {
        if (!Object.hasOwn(styles,name) || styles[name]) return;
        pending.push(read(doc,group+'-'+name+'.css',async response=>{ styles[name] = await response.text(); }));
    }
    if (values.appearance !== 'base') ensure('appearanceStyles',appearanceStyles,values.appearance);
    if (values.palette !== 'default') ensure('paletteStyles',paletteStyles,values.palette);
    else ensure('showcaseStyles',showcaseStyles,values.baseTheme);
    if (pending.length) return Promise.all(pending);
}
