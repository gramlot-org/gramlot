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
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify(dark));
    const unmount = mount();
    assert.equal(app.data.getItem('project.appearance'),'outlined');
    assert.equal(window.document.documentElement.dataset.theme,'dark');
    assert.equal(delivered.a.at(-1).target, origin);
    assert.deepEqual(delivered.b.at(-1).message,{type:THEME_SET,...dark,...focusDefaults,...stylingDefaults});
    assert.equal(delivered.foreign.length + delivered.opaque.length,0);
    const stray = window.document.createElement('iframe');
    window.document.body.append(stray);
    for(const source of [stray.contentWindow,get('opaque'),get('foreign')]) {
        incoming(source,{type:'index:theme-change',key:'theme',value:'light'});
    }
    incoming(get('a'),{type:'index:theme-change',key:'theme',value:'light'},'https://other.test');
    incoming(get('a'),{type:'index:theme-change',key:'appearance',value:'unregistered'});
    assert.equal(app.data.getItem('project.theme'),'dark');
    incoming(get('a'),{type:'index:theme-change',key:'theme',value:'light'});
    assert.equal(app.data.getItem('project.theme'),'light');
    assert.equal(delivered.b.at(-1).message.theme,'light');
    assert.equal(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).theme,'light');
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
    assert.equal(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')).density,-3);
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
    window.localStorage.setItem(key,JSON.stringify(dark));
    const stop = mount();
    const read = name => app.data.getItem('project.' + name);
    assert.ok(read('outline') instanceof Bag);
    assert.equal(read('focusRing'),'none');
    for (const [name,value] of Object.entries(focusDefaults)) assert.equal(read(name),value);
    const profileCss = window.document.head.lastElementChild.firstChild;
    for (const [name,value] of Object.entries(custom)) app.data.setItem('project.' + name,value);
    assert.equal(window.document.head.lastElementChild.firstChild,profileCss);
    assert.deepEqual(sent.at(-1),{type:THEME_SET,...dark,...stylingDefaults,...custom});
    const html = window.document.documentElement;
    assert.equal(html.dataset.theme,'dark');
    assert.equal(window.document.head.lastElementChild.textContent,[appearanceStyles.outlined,paletteStyles.teal,densityStyles[2]].join('\n'));
    assert.ok(html.classList.contains('gramlot-focus-ring'));
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-outline'),'2px dotted #314159');
    assert.equal(html.style.getPropertyValue('--gramlot-focus-custom-color'),'#314159');
    const saved = window.localStorage.getItem(key);
    assert.deepEqual(JSON.parse(saved),{...dark,...stylingDefaults,...custom});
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
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key)),{...dark,...stylingDefaults,...custom,focusRing:'none'});
    stop();
});

test('a child validates the complete theme and sends a single edited outline field to its owner', t => {
    const parent = new JSDOM('').window;
    t.after(() => parent.close());
    const posted = [];
    parent.postMessage = message => posted.push(message);
    const {app,incoming,mount} = fixture(t,{parent});
    const stop = mount();
    const message = {type:THEME_SET,...dark,...stylingDefaults,...custom};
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
    incoming(parent,{type:THEME_SET,...dark,...focusDefaults,...stylingDefaults});
    const style = window.document.head.lastElementChild;
    assert.equal(window.document.documentElement.dataset.theme,'dark');
    const css = [appearanceStyles.outlined,paletteStyles.teal,densityStyles[2]].join('\n');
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
    incoming(parent,{type:THEME_SET,themeName:'base',theme:'auto',appearance:'base',palette:'default',density:0,...focusDefaults,...stylingDefaults});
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
    child.incoming(owner,{type:THEME_SET,...dark,...focusDefaults,...stylingDefaults},'null');
    assert.equal(child.window.document.documentElement.dataset.theme,'dark');
    const root = fixture(t);
    const styles = root.window.document.head.querySelectorAll('style').length;
    const stop = root.mount();
    assert.equal(root.window.document.head.querySelectorAll('style').length,styles);
    assert.equal(root.app.data.getItem('project.appearance'),'base');
    assert.equal(root.app.data.getItem('project.density'),0);
    assert.equal(root.app.data.getItem('project.theme'),'auto');
    assert.equal(root.window.document.documentElement.hasAttribute('data-theme'),false);
    const overlay = root.window.document.createElement('link');
    overlay.rel = 'stylesheet';
    overlay.href = '/themes/joanna/theme.css';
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
    changed(other,dark);
    assert.equal(app.data.getItem('project.theme'),'auto');
    changed(key,dark);
    assert.equal(app.data.getItem('project.theme'),'dark');
    assert.equal(app.data.getItem('project.appearance'),'outlined');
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
    const joanna=add('/themes/joanna/theme.css?build=4');
    joanna.media = 'screen';
    const densities = ['compact','wide'].map(name => add('/themes/densities/' + name + '.css'));
    const appCss=add('/customer/themes/joanna/theme.css');
    const other=add('https://other.test/themes/mimi/theme.css');
    const disabled=add('/themes/palettes/compact.css',true);
    const localStyle=window.document.createElement('style');
    localStyle.textContent='.brand { color: red; }'; window.document.head.append(localStyle);
    incoming(owner,{type:THEME_SET,themeName:'base',theme:'auto',appearance:'base',palette:'default',density:0,...focusDefaults,...stylingDefaults});
    assert.equal(joanna.media,'not all');
    for (const link of densities) assert.equal(link.media,'not all');
    assert.equal(appCss.disabled,false);
    assert.equal(other.disabled,false);
    assert.equal(disabled.disabled,true);
    assert.equal(localStyle.textContent,'.brand { color: red; }');
    assert.equal(joanna.previousElementSibling.href,origin+'/themes/gramlot-base/theme.css');
    const installedBase = joanna.previousElementSibling;
    const late=add('/themes/palettes/teal.css');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(late.media,'not all');
    late.href='/application.css';
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(late.getAttribute('media'),null);
    app.dispose();
    assert.equal(joanna.media,'screen');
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
    saved.window.localStorage.setItem('gramlot.index.theme:/saved',JSON.stringify(dark));
    saved.mount();
    assert.equal(saved.app.data.getItem('project.appearance'),'outlined');
    assert.equal(saved.app.data.getItem('project.density'),2);
    const authored = fixture(t,{url:origin + '/authored', screen:{width:393, height:852}});
    authored.app.data.setItem('project.appearance','elevated');
    authored.mount();
    assert.equal(authored.app.data.getItem('project.appearance'),'elevated');
    assert.equal(authored.app.data.getItem('project.density'),0);
});

test('missing or stale density starts at zero while preserving other preferences', t => {
    const saved = {appearance:'elevated',palette:'purple',theme:'dark',...custom};
    for (const [screen,stored] of [[desktopScreen, saved],[{width:393,height:852},{...saved,density:'compact'}]]) {
        const {window,app,mount} = fixture(t,{screen});
        window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify(stored));
        mount();
        for (const [key,value] of Object.entries({...saved,density:0})) assert.equal(app.data.getItem('project.' + key),value);
        app.data.setItem('project.density',2);
        assert.deepEqual(JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app')),{themeName:'base',...saved,density:2,...stylingDefaults});
    }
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
            [appearanceStyles.base,paletteStyles.purple,densityStyles[density]].join('\n'));
        assert.equal(app.data.getItem('project.appearance'),'base');
        assert.equal(app.data.getItem('project.palette'),'purple');
    }
});

test('retired appearance and palette choices do not clear mode, density or focus', t => {
    const {window,app,mount} = fixture(t);
    const saved = {appearance:'retired',palette:'joanna',theme:'dark',density:3,...custom};
    window.localStorage.setItem('gramlot.index.theme:/app',JSON.stringify(saved));
    mount();
    for (const [key,value] of Object.entries({...saved,appearance:'base',palette:'default'})) {
        assert.equal(app.data.getItem('project.' + key),value);
    }
});

test('Styling persists independently and validates each saved adjustment', t => {
    const {app,window,mount} = fixture(t);
    const key = 'gramlot.index.theme:/app';
    window.localStorage.setItem(key,JSON.stringify({...dark,'styling.weight':-3,'styling.contrast':5,'styling.borders':-1}));
    mount();
    assert.equal(app.data.getItem('project.styling.weight'),-3);
    assert.equal(app.data.getItem('project.styling.contrast'),0);
    assert.equal(app.data.getItem('project.styling.borders'),2);
    app.data.setItem('project.styling.borders',0);
    app.data.setItem('project.styling.elevation',-4);
    const saved = JSON.parse(window.localStorage.getItem(key));
    assert.deepEqual(saved,{...dark,...focusDefaults,...stylingDefaults,'styling.weight':-3,'styling.iconWeight':-3,'styling.elevation':-4,'styling.borders':0});
    app.data.setItem('project.styling.elevation',2.5);
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key)),saved);
});

test('presets keep mode, palette and focus, restore the selected name and reject collisions', t => {
    const {app,window,mount} = fixture(t);
    const set = (key,value) => app.data.setItem('project.' + key,value);
    const read = key => app.data.getItem('project.' + key);
    const stop = mount();
    set('palette','teal'); set('theme','dark'); set('focusRing','thin');
    set('preset.selected','Blueprint');
    assert.deepEqual(['appearance','density','styling.roundness','palette','theme','focusRing'].map(read),
        ['outlined',-3,-4,'teal','dark','thin']);
    const node = app.dom.getBaseSourceNode(window.document.getElementById('index'));
    const save = name => {
        node.FIRE('.preset.edit');
        set('preset.draft',name);
        node.FIRE('.preset.save');
    };
    save('A');
    assert.equal(read('preset.selected'),'user-a');
    save('B');
    assert.equal(read('preset.selected'),'user-b');
    set('preset.selected','user-a');
    stop();
    mount();
    assert.equal(read('preset.selected'),'user-a');
    set('density',1);
    save('B');
    assert.ok(read('preset.open'));
    assert.ok(read('preset.error'));
    const library = JSON.parse(window.localStorage.getItem('gramlot.index.theme:/app:presets'));
    assert.deepEqual(library.map(item => [item.name,item.values.density]),[['B',-3],['A',-3]]);
    for (const item of library) for (const key of ['palette','theme','focusRing']) assert.ok(!(key in item.values));
});

test('stored shared weight splits once and zero remains an explicit icon choice', t => {
    const {app,window,mount} = fixture(t);
    const key = 'gramlot.index.theme:/app';
    const old = {...stylingDefaults, 'styling.weight':-3, appearance:'outlined', density:-3};
    delete old['styling.iconWeight'];
    window.localStorage.setItem(key+':presets',JSON.stringify([{name:'Ink',values:old}]));
    const read = path => app.data.getItem('project.'+path);
    const set = (path,value) => app.data.setItem('project.'+path,value);
    const stop = mount();
    set('preset.selected','user-ink');
    assert.equal(read('styling.iconWeight'),-3);
    assert.equal(read('spacingLabel'),'12.5%');
    set('styling.iconWeight',0);
    assert.equal(read('styling.weight'),-3);
    const node = app.dom.getBaseSourceNode(window.document.getElementById('index'));
    node.FIRE('.preset.edit');
    set('preset.draft','Independent');
    node.FIRE('.preset.save');
    stop();
    mount();
    assert.equal(read('styling.iconWeight'),0);
    assert.equal(read('styling.weight'),-3);
    set('preset.selected','user-ink');
    assert.equal(read('styling.iconWeight'),-3);
    set('preset.selected','user-independent');
    assert.equal(read('styling.iconWeight'),0);
    set('styling.weight',4);
    assert.equal(read('styling.iconWeight'),0);
    for (let step=-4;step<=4;step++) {
        set('density',step);
        assert.equal(read('spacingLabel'),(step+4)*12.5+'%');
    }
    assert.ok(!('spacingLabel' in JSON.parse(window.localStorage.getItem(key))));
});
