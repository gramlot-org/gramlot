import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import {stylingDefaults} from '../src/styling.js';
import {focusDefaults} from '../src/focus-ring.js';
import {densityStyles} from '../src/density.js';
import {appearanceStyles, paletteStyles} from '../src/index-page-styles.js';
import {PHONE_SCREEN_SIDE, THEME_READY, THEME_SET} from '../src/index-theme.js';

const origin = 'https://app.test';
const selection = {style:{name:'Soft',palette:'teal',density:2}};
const surfaces = `:root {
        --gramlot-color-bg-container: light-dark(rgb(245 245 245), rgb(20 20 20));
        --gramlot-color-bg-base: light-dark(rgb(245 245 245), rgb(10 10 10));
        --gramlot-color-bg-layout: light-dark(rgb(235 235 235), rgb(10 10 10));
        --gramlot-color-bg-elevated: light-dark(rgb(250 250 250), rgb(31 31 31));
    }`;
const protocol = {brightness:0,tint:'#808080',bevel:0,iconSize:9,iconBoxPadding:-1,iconBoxRadius:-1,spacingX:0,spacingY:0,baseTheme:'Standard',labelPosition:'tooltip',fontSize:0,motion:true,styleThemes:{}};
const dark = {themeName:'base', theme:'dark', appearance:'outlined', palette:'teal', density:2};
const custom = {focusRing:'custom', 'outline.width':2, 'outline.style':'dotted', 'outline.color':'#314159', 'outline.offset':-1};
// jsdom has a 0 x 0 screen. The fixture gives a desktop screen unless the test passes another one.
const desktopScreen = {width:1440, height:900};
function fixture(t, {url = origin + '/app', parent, frames = [], screen = desktopScreen} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {url});
    for (const side of ['width','height']) Object.defineProperty(window.screen,side,{value:screen[side],configurable:true});
    if (parent) Object.defineProperty(window,'parent',{value:parent});
    const app = new Gramlot({document:window.document,transport:false});
    const builder = new GramlotBuilder();
    const shell = builder.root.div({id:'index',datapath:'project'});
    for (const [id,src,attrs] of frames) shell.iframe({lazy: false, id,src,...attrs});
    app.src.startSource(builder.source);
    t.after(() => { app.dispose(); window.close(); });
    const incoming = (source,data,senderOrigin = origin) => window.dispatchEvent(new window.MessageEvent('message',
        {source,data,origin:senderOrigin}));
    return {app,window,incoming,mount:() => app.dom.mountIndexTheme('project')};
}

test('the root shares the saved theme with owned tabs, accepts one field from a child and updates siblings', t => {
    const {app,window,incoming,mount} = fixture(t,{frames:[['a','/one'],['b','/two'],['foreign','https://other.test/'],['opaque','/preview',{sandbox:''}]]});
    const get = id => window.document.getElementById(id).contentWindow;
    const delivered = {};
    for (const id of ['a','b','foreign','opaque']) {
        delivered[id] = [];
        get(id).postMessage = (message,target) => delivered[id].push({message,target});
    }
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify(selection));
    const unmount = mount();
    assert.equal(app.data.getItem('project.appearance'),'tonal');
    assert.equal(window.document.documentElement.dataset.theme,undefined);
    assert.equal(delivered.a.at(-1).target, origin);
    assert.deepEqual(delivered.b.at(-1).message,{type:THEME_SET,...protocol,...dark,baseTheme:'Soft',theme:'auto',appearance:'tonal',...focusDefaults,...stylingDefaults});
    assert.equal(delivered.foreign.length + delivered.opaque.length,0);
    const stray = window.document.createElement('iframe');
    window.document.body.append(stray);
    for(const source of [stray.contentWindow,get('opaque'),get('foreign')]) {
        incoming(source,{type:'index:theme-change',key:'theme',value:'light'});
    }
    incoming(get('a'),{type:'index:theme-change',key:'theme',value:'light'},'https://other.test');
    incoming(get('a'),{type:'index:theme-change',key:'appearance',value:'unregistered'});
    assert.equal(app.data.getItem('project.theme'),'auto');
    incoming(get('a'),{type:'index:theme-change',key:'theme',value:'light'});
    assert.equal(app.data.getItem('project.theme'),'light');
    assert.equal(delivered.b.at(-1).message.theme,'light');
    assert.equal(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).style.name,'Soft');
    incoming(get('b'),{type:THEME_READY});
    assert.equal(delivered.b.at(-1).message.theme,'light');
    app.data.setItem('project.palette','indigo');
    assert.equal(delivered.a.at(-1).message.palette,'indigo');
    for (const value of ['2', 'invalid', -5, 5, 0.5, null, false]) {
        incoming(get('a'),{type:'index:theme-change',key:'density',value});
        assert.equal(app.data.getItem('project.density'),2);
    }
    incoming(get('a'),{type:'index:theme-change',key:'density',value:-3});
    assert.equal(app.data.getItem('project.density'),-3);
    assert.equal(delivered.b.at(-1).message.density,-3);
    assert.equal(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).style.density,-3);
    for (const [key,value,invalid] of [['brightness',-2,5],['tint','#ffd080','red']]) {
        incoming(get('a'),{type:'index:theme-change',key,value});
        incoming(get('a'),{type:'index:theme-change',key,value:invalid});
        assert.equal(app.data.getItem('project.'+key),value);
        assert.equal(delivered.b.at(-1).message[key],value);
    }
    // A tool can move the rendered panel in the same document without moving its Source.
    const detached = window.document.getElementById('a');
    window.document.body.append(detached);
    const received = [];
    detached.contentWindow.postMessage = message => received.push(message);
    incoming(detached.contentWindow,{type:THEME_READY});
    assert.equal(received.at(-1).palette,'indigo');
    detached.remove();
    unmount();
});

test('the focus preset and outline Bag persist with the theme and reach owned frames', t => {
    const {app,window,incoming,mount} = fixture(t,{frames:[['a','/one']]});
    const frame = window.document.getElementById('a').contentWindow;
    const sent = [];
    frame.postMessage = message => sent.push(message);
    const key = 'gramlot.index.theme:/app';
    window.localStorage.setItem(key,JSON.stringify(selection));
    const stop = mount();
    const read = name => app.data.getItem('project.' + name);
    assert.ok(read('outline') instanceof Bag);
    assert.equal(read('focusRing'),'none');
    for (const [name,value] of Object.entries(focusDefaults)) assert.equal(read(name),value);
    const profileCss = window.document.head.lastElementChild.firstChild;
    for (const [name,value] of Object.entries(custom)) app.data.setItem('project.' + name,value);
    assert.equal(window.document.head.lastElementChild.firstChild,profileCss);
    assert.deepEqual(sent.at(-1),{type:THEME_SET,...protocol,...dark,baseTheme:'Soft',theme:'auto',appearance:'tonal',...stylingDefaults,...custom});
    const html = window.document.documentElement;
    assert.equal(html.dataset.theme,undefined);
    assert.equal(window.document.head.lastElementChild.textContent,[appearanceStyles.tonal,paletteStyles.teal,densityStyles[2]].join('\n') + surfaces);
    assert.ok(html.classList.contains('gramlot-focus-ring'));
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-outline'),'2px dotted #314159');
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-color'),'#314159');
    const saved = window.localStorage.getItem(key);
    assert.deepEqual(JSON.parse(saved),{...selection,brightness:0,tint:'#808080',theme:'auto',...custom});
    const reload = fixture(t);
    reload.window.localStorage.setItem(key,saved);
    reload.mount();
    for (const [name,value] of Object.entries(custom)) assert.equal(reload.app.data.getItem('project.' + name),value);
    const count = sent.length;
    for (const [key,value] of [['focusRing',true],['outline.width','3'],['outline.offset',Infinity],
        ['outline.style','inherit'],['outline.color','red'],['outline.extra',1],[['focusRing'],'thin']]) {
        incoming(frame,{type:'index:theme-change',key,value});
    }
    assert.equal(sent.length,count);
    incoming(frame,{type:'index:theme-change',key:'focusRing',value:'none'});
    assert.equal(read('focusRing'),'none');
    assert.equal(read('outline.color'),custom['outline.color']);
    assert.ok(!html.classList.contains('gramlot-focus-ring'));
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-outline'),'');
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-color'),'');
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-offset'),'');
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key)),{...selection,brightness:0,tint:'#808080',theme:'auto',...custom,focusRing:'none'});
    stop();
});

test('a child validates the complete theme and sends a single edited outline field to its owner', t => {
    const parent = new JSDOM('').window;
    t.after(() => parent.close());
    const posted = [];
    parent.postMessage = message => posted.push(message);
    const {app,incoming,mount} = fixture(t,{parent});
    const stop = mount();
    const message = {type:THEME_SET,...protocol,...dark,...stylingDefaults,...custom};
    incoming(parent,{...message,'outline.color':'url(unsafe)'});
    assert.equal(app.data.getItem('project.focusRing'),'none');
    incoming(parent,message);
    assert.equal(app.data.getItem('project.focusRing'),'custom');
    assert.equal(app.data.getItem('project.outline.color'),'#314159');
    assert.equal(app.data.getItem('project.type'),null);
    app.data.setItem('project.outline.width',3);
    assert.deepEqual(posted.at(-1),{type:'index:theme-change',key:'outline.width',value:3});
    stop();
});

test('ordinary child pages adopt the parent theme before or after startup, then retain their field and focus', t => {
    const parent = new JSDOM('').window;
    t.after(() => parent.close());
    const messages = [];
    parent.postMessage = (message,target) => messages.push({message,target});
    const {app,window,incoming,mount} = fixture(t,{parent});
    assert.equal(messages[0].message.type,THEME_READY);
    assert.equal(messages[0].target,origin);
    app.dom.setFrameAppearance('elevated');
    const input = window.document.createElement('input');
    window.document.body.append(input);
    input.focus(); input.value='draft'; input.setSelectionRange(1,4);
    incoming(parent,{type:THEME_SET,...protocol,...dark,...focusDefaults,...stylingDefaults});
    const style = window.document.head.lastElementChild;
    assert.equal(window.document.documentElement.dataset.theme,'dark');
    const css = [appearanceStyles.outlined,paletteStyles.teal,densityStyles[2]].join('\n') + surfaces;
    assert.equal(style.textContent,css);
    app.dom.setFrameAppearance('tonal');
    assert.equal(style.textContent,css);
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify({theme:'light',appearance:'tonal',palette:'default'}));
    app.data.setItem('project.appearance','tonal');
    const unmount = mount();
    assert.equal(app.data.getItem('project.appearance'),'outlined');
    assert.equal(app.data.getItem('project.palette'),'teal');
    assert.equal(messages.filter(({message})=>message.type==='index:theme-change').length,0);
    app.data.setItem('project.appearance','base');
    assert.deepEqual(messages.at(-1).message,{type:'index:theme-change',key:'appearance',value:'base'});
    incoming(parent,{type:THEME_SET,...protocol,themeName:'base',theme:'auto',appearance:'base',palette:'default',density:0,...focusDefaults,...stylingDefaults});
    assert.equal(window.document.documentElement.hasAttribute('data-theme'),false);
    assert.equal(window.document.activeElement,input);
    assert.equal(input.value,'draft');
    assert.deepEqual([input.selectionStart,input.selectionEnd],[1,4]);
    assert.equal(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).theme,'light');
    unmount();
});

test('file export uses the owning windows and null origin; a standalone page keeps its authored defaults', t => {
    const owner = new JSDOM('').window;
    t.after(() => owner.close());
    const posted = [];
    owner.postMessage = (message,target) => posted.push({message,target});
    const child = fixture(t,{url:'file:///tmp/child.html',parent:owner});
    assert.equal(posted[0].target,'*');
    child.incoming(owner,{type:THEME_SET,...protocol,...dark,...focusDefaults,...stylingDefaults},'null');
    assert.equal(child.window.document.documentElement.dataset.theme,'dark');
    const root = fixture(t);
    const styles = root.window.document.head.querySelectorAll('style').length;
    const stop = root.mount();
    assert.equal(root.window.document.head.querySelectorAll('style').length,styles + 1);
    assert.equal(root.app.data.getItem('project.appearance'),'base');
    assert.equal(root.app.data.getItem('project.density'),0);
    assert.equal(root.app.data.getItem('project.theme'),'auto');
    assert.equal(root.window.document.documentElement.hasAttribute('data-theme'),false);
    const overlay = root.window.document.createElement('link');
    overlay.rel = 'stylesheet';
    overlay.href = '/themes/palettes/indigo.css';
    root.window.document.head.append(overlay);
    root.app.data.setItem('project.focusRing','thin');
    assert.equal(overlay.media,'');
    stop();
});

test('top-level browser tabs synchronize only their pathname or explicit group and never echo storage changes', t => {
    const shell = fixture(t,{url:origin+'/gallery/'});
    const {window,app} = shell;
    const key = 'gramlot.index.theme:group:galleries';
    const other = 'gramlot.index.theme:group:unrelated';
    app.data.setItem('project.themeGroup','galleries');
    const stop = shell.mount();
    const writes = [];
    const save = window.Storage.prototype.setItem;
    window.Storage.prototype.setItem = function(name,value) {
        writes.push(name);
        return save.call(this,name,value);
    };
    const changed = (name,value) => {
        save.call(window.localStorage,name,JSON.stringify(value));
        window.dispatchEvent(new window.StorageEvent('storage',{key:name,newValue:JSON.stringify(value),
            storageArea:window.localStorage,url:origin+'/chart_gallery/'}));
    };
    changed(other,selection);
    assert.equal(app.data.getItem('project.theme'),'auto');
    changed(key,selection);
    assert.equal(app.data.getItem('project.theme'),'auto');
    assert.equal(app.data.getItem('project.appearance'),'tonal');
    assert.deepEqual(writes,[]);
    app.data.setItem('project.palette','indigo');
    assert.deepEqual(writes,[key]);
    stop();
    const separate = fixture(t,{url:origin+'/separate/'});
    const release = separate.mount();
    separate.app.data.setItem('project.theme','dark');
    assert.ok(separate.window.localStorage.getItem('gramlot.index.theme:/separate/'));
    assert.equal(separate.window.localStorage.getItem(key),null);
    release();
});

test('an inherited theme supersedes only canonical linked profiles, densities and palettes and restores them on disposal', async t => {
    const owner = new JSDOM('').window;
    t.after(() => owner.close());
    owner.postMessage = () => {};
    const {window,app,incoming} = fixture(t,{parent:owner,url:origin+'/client/page'});
    const add = (path,disabled=false) => {
        const link=window.document.createElement('link');
        link.rel='stylesheet'; link.href=path; link.disabled=disabled;
        window.document.head.append(link);
        return link;
    };
    const outlined=add('/themes/appearances/outlined.css?build=4');
    outlined.media = 'screen';
    const densities = ['compact','wide'].map(name => add('/themes/densities/' + name + '.css'));
    const appCss=add('/customer/themes/appearances/outlined.css');
    const other=add('https://other.test/themes/palettes/indigo.css');
    const disabled=add('/themes/palettes/green.css',true);
    const localStyle=window.document.createElement('style');
    localStyle.textContent='.brand { color: red; }'; window.document.head.append(localStyle);
    incoming(owner,{type:THEME_SET,...protocol,themeName:'base',theme:'auto',appearance:'base',palette:'default',density:0,...focusDefaults,...stylingDefaults});
    assert.equal(outlined.media,'not all');
    for (const link of densities) assert.equal(link.media,'not all');
    assert.equal(appCss.disabled,false);
    assert.equal(other.disabled,false);
    assert.equal(disabled.disabled,true);
    assert.equal(localStyle.textContent,'.brand { color: red; }');
    assert.equal(outlined.previousElementSibling.href,origin+'/themes/gramlot-base/theme.css');
    const installedBase = outlined.previousElementSibling;
    const late=add('/themes/palettes/teal.css');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(late.media,'not all');
    late.href='/application.css';
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(late.getAttribute('media'),null);
    app.dispose();
    assert.equal(outlined.media,'screen');
    for (const link of densities) assert.equal(link.getAttribute('media'),null);
    assert.equal(installedBase.isConnected,false);
    assert.equal(disabled.disabled,true);
    assert.equal(localStyle.isConnected,true);
});

test('a phone screen gets the tonal appearance by default; a saved or authored choice wins', t => {
    const phone = fixture(t,{screen:{width:393, height:852}});
    phone.mount();
    assert.equal(phone.app.data.getItem('project.appearance'),'tonal');
    assert.equal(phone.app.data.getItem('project.density'),0);
    // The short side decides, so a rotated phone is still a phone.
    const rotated = fixture(t,{url:origin + '/rotated', screen:{width:852, height:393}});
    rotated.mount();
    assert.equal(rotated.app.data.getItem('project.appearance'),'tonal');
    assert.equal(rotated.app.data.getItem('project.density'),0);
    const tablet = fixture(t,{url:origin + '/tablet', screen:{width:PHONE_SCREEN_SIDE, height:1024}});
    tablet.mount();
    assert.equal(tablet.app.data.getItem('project.appearance'),'base');
    assert.equal(tablet.app.data.getItem('project.density'),0);
    const saved = fixture(t,{url:origin + '/saved', screen:{width:393, height:852}});
    saved.window.localStorage.setItem('gramlot.index.theme:/saved',JSON.stringify(selection));
    saved.mount();
    assert.equal(saved.app.data.getItem('project.appearance'),'tonal');
    assert.equal(saved.app.data.getItem('project.density'),2);
    const authored = fixture(t,{url:origin + '/authored', screen:{width:393, height:852}});
    authored.app.data.setItem('project.appearance','elevated');
    authored.mount();
    assert.equal(authored.app.data.getItem('project.appearance'),'elevated');
    assert.equal(authored.app.data.getItem('project.density'),0);
});

test('density follows the profile and palette in the cascade and does not change either choice', t => {
    const {window,app,mount} = fixture(t);
    app.data.setItem('project.appearance','base');
    app.data.setItem('project.palette','purple');
    app.data.setItem('project.density',2);
    mount();
    for (let density = -4; density <= 4; density++) {
        app.data.setItem('project.density',density);
        assert.equal(window.document.head.lastElementChild.textContent,
            [appearanceStyles.base,paletteStyles.purple,densityStyles[density]].join('\n') + surfaces);
        assert.equal(app.data.getItem('project.appearance'),'base');
        assert.equal(app.data.getItem('project.palette'),'purple');
    }
});


test('theme changes and reset replace all variations, preserving focus',t=>{
    const {app,window,mount} = fixture(t);
    mount();
    const set = (key,value)=>app.data.setItem('project.style.'+key,value);
    const read = key=>app.data.getItem('project.style.'+key);
    app.data.setItem('project.focusRing','thin');
    set('density',3); set('palette','teal'); set('motion',false);
    set('name','Blueprint');
    assert.deepEqual(['density','roundness','palette','motion'].map(read),[-3,-4,'default',true]);
    set('fontSize',2); set('motion',false);
    assert.match(window.document.head.lastElementChild.textContent,/--gramlot-font-scale:1.125/);
    set('reset',true);
    assert.equal(read('fontSize'),0);
    assert.equal(app.data.getItem('project.focusRing'),'thin');
    assert.deepEqual(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).style,{name:'Blueprint'});
});

test('login combines browser choices with a branded theme and saves only subsequent changes',async t=>{
    const {app,window,mount} = fixture(t);
    app.data.setItem('project.styleThemes',new Bag({Office:{base:'Soft',css:':root{--office:1}',branded:true,
        min:{density:-1},max:{density:2},defaults:{fontSize:2}}}));
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify(selection));
    mount();
    const saved = [];
    await app.dom.loginStyle(local=>{
        assert.deepEqual(local,selection.style);
        return {name:'Office',density:local.density};
    },value=>saved.push(value));
    assert.deepEqual(saved,[]);
    assert.equal(app.data.getItem('project.style.locked.palette'),true);
    assert.equal(app.data.getItem('project.style.fontSize'),2);
    assert.match(window.document.head.lastElementChild.textContent,/--office:1/);
    app.data.setItem('project.style.density',1);
    assert.deepEqual(saved,[{name:'Office',density:1}]);
    await assert.rejects(app.dom.loginStyle(()=>({name:'Office',palette:'teal'})),TypeError);
    await assert.rejects(app.dom.loginStyle(()=>({name:'Office',density:4})),TypeError);
});

test('invalid saved style is ignored and login cannot overwrite a more recent edit',async t=>{
    const {app,window,mount} = fixture(t);
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify({style:{name:'Soft',density:'4'}}));
    mount();
    assert.equal(app.data.getItem('project.style.name'),'Standard');
    const pending = app.dom.loginStyle(async()=>({name:'Soft'}));
    app.data.setItem('project.style.name','Elegant');
    await pending;
    assert.equal(app.data.getItem('project.style.name'),'Elegant');
});

test('application themes map semantic icons and restore their toolbar presentation',t=>{
    const {app,window,mount} = fixture(t);
    window.document.documentElement.setAttribute('data-gramlot-theme-root','/themes/');
    app.data.setItem('project.styleThemes',new Bag({Branch:{base:'Soft',css:'',branded:false,
        defaults:{labelPosition:'auto'},icons:{save:'undo'}}}));
    mount();
    app.data.setItem('project.style.name','Branch');
    assert.match(window.document.head.lastElementChild.textContent,/--gramlot-comp-icon-image-save:url\("\/themes\/gramlot-index\/phosphor\/undo.svg"\)/);
    app.data.setItem('project.style.labelPosition','below');
    app.data.setItem('project.style.reset',true);
    assert.equal(app.data.getItem('project.style.labelPosition'),'auto');
    app.data.setItem('project.style.name','Standard');
    assert.doesNotMatch(window.document.head.lastElementChild.textContent,/--gramlot-comp-icon-image-save/);
});

test('two-axis offsets use the selected theme as origin, persist and reset together',t=>{
    const {app,window,mount}=fixture(t);
    mount();
    app.data.setItem('project.style.name','Blueprint');
    const css=()=>window.document.head.lastElementChild.textContent;
    const original=css();
    app.data.setItem('project.style.spacing',new Bag({x:30,y:-30}));
    assert.match(css(),/--gramlot-grid-cell-padding: 2.6px 7.8px/);
    const key='gramlot.index.theme:/app';
    const stored=window.localStorage.getItem(key);
    assert.deepEqual(JSON.parse(stored).style,{name:'Blueprint',spacingX:30,spacingY:30});
    const second=fixture(t);
    second.window.localStorage.setItem(key,stored);
    second.mount();
    assert.equal(second.app.data.getItem('project.style.spacing.x'),30);
    assert.equal(second.app.data.getItem('project.style.spacing.y'),-30);
    assert.equal(second.window.document.head.lastElementChild.textContent,css());
    app.data.setItem('project.style.spacing',new Bag({x:30,y:30}));
    assert.match(css(),/--gramlot-grid-cell-padding: 1.4px 7.8px/);
    app.data.setItem('project.style.spacing',new Bag({x:50,y:-50}));
    assert.match(css(),/--gramlot-grid-cell-padding: 3px 9px/);
    const expanded=fixture(t);
    expanded.window.localStorage.setItem(key,window.localStorage.getItem(key));
    expanded.mount();
    assert.equal(expanded.app.data.getItem('project.style.spacing.x'),50);
    assert.equal(expanded.app.data.getItem('project.style.spacing.y'),-50);
    app.data.setItem('project.style.spacing',new Bag({x:-50,y:50}));
    assert.match(css(),/--gramlot-grid-cell-padding: 1px 3px/);
    const minimum=css();
    for(const point of [{x:50.1,y:0},{x:0,y:-50.1}]) {
        app.data.setItem('project.style.spacing',new Bag(point));
        assert.equal(css(),minimum);
    }
    app.data.setItem('project.style.reset',true);
    assert.equal(css(),original);
    assert.equal(app.data.getItem('project.density'),-3);
});

test('Style restores theme weights and clears spacing adjustments when the theme changes', t => {
    const {app,mount} = fixture(t);
    const read = path => app.data.getItem('project.'+path);
    const set = (path,value) => app.data.setItem('project.'+path,value);
    const stop = mount();
    set('style.name','Faro');
    assert.equal(read('styling.weight'),4);
    assert.equal(read('styling.iconWeight'),4);
    set('styling.iconWeight',0);
    assert.equal(read('styling.weight'),4);
    assert.equal(read('styling.iconWeight'),0);
    set('style.spacing.x',20);
    set('style.name','Officina');
    assert.equal(read('style.spacing.x'),0);
    assert.equal(read('style.density'),-3);
    assert.equal(read('styling.weight'),0);
    assert.equal(read('styling.iconWeight'),0);
    stop();
});

test('General keeps the selected scheme across Style edits, reset and reload', t => {
    const current = fixture(t);
    current.mount();
    const key = 'gramlot.index.theme:/app';
    current.app.data.setItem('project.brightness',-2);
    current.app.data.setItem('project.tint','#ffa080');
    for (const scheme of ['dark','light','auto']) {
        current.app.data.setItem('project.theme',scheme);
        current.app.data.setItem('project.style.name',scheme === 'light' ? 'Pillow' : 'Standard');
        current.app.data.setItem('project.style.reset',true);
        const next = fixture(t);
        next.window.localStorage.setItem(key,current.window.localStorage.getItem(key));
        next.mount();
        for (const {app,window} of [current,next]) {
            assert.equal(app.data.getItem('project.theme'),scheme);
            assert.equal(app.data.getItem('project.brightness'),-2);
            assert.equal(app.data.getItem('project.tint'),'#ffa080');
            assert.equal(window.document.documentElement.dataset.theme,scheme === 'auto' ? undefined : scheme);
        }
    }
});

test('AppSwitcher shares only validated widget choices between owned frames and late arrivals', t => {
    const owner = fixture(t,{frames:[['a','/one'],['b','/two']]});
    const a = owner.window.document.getElementById('a').contentWindow;
    const b = owner.window.document.getElementById('b').contentWindow;
    const sent = [], replies = [];
    a.postMessage = message => sent.push(message);
    b.postMessage = () => {};
    owner.app.data.setItem('project.shareWidgets',true);
    owner.app.data.setItem('_gramlot.settings.private','local');
    owner.mount();
    const parent = {postMessage:message => replies.push(message)};
    const child = fixture(t,{parent});
    child.app.data.setItem('_gramlot.settings.private','child');
    child.incoming(parent,sent.at(-1));
    child.app.data.setItem('_gramlot.settings.widgets.variant','card');
    const change = replies.at(-1);
    assert.equal(change.field,'widgets.variant');
    owner.incoming(a,change);
    assert.equal(owner.app.data.getItem('_gramlot.settings.widgets.variant'),'card');
    owner.incoming(a,{...change,field:'private'});
    owner.incoming(a,{...change,value:'invalid'});
    owner.incoming(a,{...change,value:'theme'},'https://unknown.test');
    assert.equal(owner.app.data.getItem('_gramlot.settings.private'),'local');
    owner.incoming(a,{type:THEME_READY});
    assert.equal(sent.at(-1).widgets['widgets.variant'],'card');
    assert.ok(!Object.hasOwn(sent.at(-1).widgets,'private'));
    owner.app.data.setItem('_gramlot.settings.widgets.variant','theme');
    const count = replies.length;
    child.incoming(parent,sent.at(-1));
    assert.equal(child.app.data.getItem('_gramlot.settings.widgets.variant'),'theme');
    assert.equal(child.app.data.getItem('_gramlot.settings.private'),'child');
    assert.equal(replies.length,count);
});
