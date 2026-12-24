import {IconRegistry} from '../src/icons.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import layout from '../src/components/layout.js';
import inputs from '../src/components/inputs.js';
import {layoutWindow} from './helpers/layout-window.js';
import {dragTabOut} from './helpers/drag-tab-out.js';
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
async function fixture(tag='tabContainer', attrs={}) {
    const {window}=new JSDOM('<main id="gramlot-root"></main>'); layoutWindow(window);
    window.HTMLElement.prototype.showPopover=function() {};
    window.HTMLElement.prototype.hidePopover=function() {};
    window.HTMLElement.prototype.scrollIntoView=function() {};
    const app=new Gramlot({document:window.document,transport:false,collections:[layout,inputs]});
    const b=new GramlotBuilder(null,{collections:[layout,inputs]});
    app.data.setItem('page','a');app.data.setItem('index',0);app.data.setItem('name','Ada');app.data.setItem('locked',true);
    app.data.setItem('mode','tabs');app.data.setItem('position','top');app.data.setItem('align','start');
    const container=b.root[tag]({id:'pages',nodeId:'pages',node_label:'pages',selectedPage:'^page',selected:'^index',...attrs});
    container.contentPane({id:'a',pageName:'a',title:'Alpha',node_label:'a'}).textbox({id:'field',value:'^name',validate_len:'2:20',live:true});
    container.contentPane({id:'b',pageName:'b',title:'Beta',node_label:'b',closable:true,onClose:'return !this.GET("locked")'}).p('Second');
    container.borderContainer({id:'c',pageName:'c',title:'Gamma',node_label:'c',closable:true}).contentPane({region:'center'}).p('Nested');
    app.src.startSource(b.toTytx());
    const events=[];
    for (const topic of ['hiding','showing','selected','closing','closed']) app.subscribe(`pages_${topic}`, payload=>events.push({topic,...payload,dataPage:app.data.getItem('page')}));
    await settle();
    const element=window.document.getElementById('pages');
    return {app,window,element,events,source:app.src.source.getNode('main.pages'),
        tab:name=>[...element.shadowRoot.querySelectorAll('[role=tab]')].find(el=>el.textContent===name),
        close:name=>element.shadowRoot.querySelector(`[aria-label="Close ${name}"]`)};
}
test('initial selection, user and Data transitions share ordered events without duplicates; drafts stay mounted',async()=>{
    const f=await fixture(), {app,element,events,window}=f;
    assert.deepEqual(events.map(e=>[e.topic,e.page,e.selected]),[['selected','a',true]]);
    const field=window.document.getElementById('field'), control=field.control, pane=window.document.getElementById('a');
    control.value='A';control.dispatchEvent(new window.Event('input',{bubbles:true}));await settle();
    assert.equal(app.data.getItem('name'),'Ada');
    events.length=0;f.tab('Beta').click();await settle();
    assert.deepEqual(events.map(e=>e.topic),['hiding','showing','selected','selected']);
    assert.deepEqual(events.slice(2).map(e=>[e.page,e.selected,e.change,e.dataPage]),[['a',false,'a_hide','b'],['b',true,'b_show','b']]);
    assert.equal(app.data.getItem('index'),1);
    events.length=0;f.tab('Beta').click();await settle();assert.equal(events.length,0);
    app.data.setItem('index',0);await settle();assert.equal(app.data.getItem('page'),'a');
    assert.equal(window.document.getElementById('field'),field);assert.equal(window.document.getElementById('a'),pane);
    assert.equal(field.control,control);assert.equal(control.value,'A');assert.equal(app.data.getItem('name'),'Ada');
    events.length=0;app.data.setItem('page','a');await settle();assert.equal(events.length,0);
    element.style.width='400px';await settle();assert.equal(events.length,0);
    app.dispose();
});
test('onClose veto, selected closure, external removal and empty state preserve application Data',async()=>{
    const f=await fixture(),{app,events,source}=f;
    f.tab('Beta').click();await settle();events.length=0;
    f.close('Beta').click();await settle();assert.equal(events.length,0);assert.ok(source.value.getNode('b'));
    app.data.setItem('locked',false);f.close('Beta').click();await settle();
    assert.equal(source.value.getNode('b'),null);assert.equal(app.data.getItem('name'),'Ada');
    assert.deepEqual(events.map(e=>e.topic),['closing','hiding','showing','selected','selected','closed']);
    assert.equal(events.at(-1).pageName,'b');assert.equal(events.at(-1).index,1);assert.equal(events.at(-1).wasSelected,true);
    assert.equal(app.data.getItem('page'),'c');assert.equal(app.data.getItem('index'),1);
    events.length=0;source.value.popNode('a');await settle();
    assert.equal(app.data.getItem('index'),0);assert.equal(events.length,0);
    f.close('Gamma').click();await settle();assert.equal(app.data.getItem('page'),null);assert.equal(app.data.getItem('index'),null);
    assert.equal(app.data.getItem('name'),'Ada');app.dispose();
});
test('closing an inactive panel emits only close notifications; stack has identical Data selection without a tab strip',async()=>{
    const f=await fixture();f.events.length=0;f.close('Gamma').click();await settle();
    assert.deepEqual(f.events.map(e=>e.topic),['closing','closed']);assert.equal(f.events[0].wasSelected,false);assert.equal(f.app.data.getItem('page'),'a');f.app.dispose();
    const s=await fixture('stackContainer');assert.equal(s.element.shadowRoot.querySelector('[role=tablist]'),null);
    s.events.length=0;s.app.data.setItem('page','c');await settle();assert.equal(s.app.data.getItem('index'),2);
    assert.deepEqual(s.events.map(e=>e.topic),['hiding','showing','selected','selected']);s.app.dispose();
});
test('keyboard selection uses tab roles and roving focus; attributes update without rebuilding panels',async()=>{
    const f=await fixture();f.tab('Alpha').dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();
    assert.equal(f.app.data.getItem('page'),'b');assert.equal(f.element.shadowRoot.activeElement,f.tab('Beta'));
    f.source.value.getNode('b').setAttr({title:'Renamed'});await settle();assert.equal(f.tab('Renamed').getAttribute('aria-selected'),'true');
    f.tab('Renamed').dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'End',bubbles:true}));await settle();assert.equal(f.app.data.getItem('page'),'c');
    f.app.dispose();await settle();
});
test('index-only selection initializes by index and named selection wins a simultaneous coherent update',async()=>{
    const f=await fixture('stackContainer',{selectedPage:null,selected:2});
    assert.equal(f.events[0].page,'c', JSON.stringify({parameters:f.element.parameters,attrs:f.source?.attr}));f.source.setAttr({selected:1});await settle();assert.equal(f.events.at(-1).page,'b');f.app.dispose();
    const g=await fixture();g.app.data.setItem('page','c');g.app.data.setItem('index',2);await settle();assert.equal(g.events.filter(e=>e.topic==='selected').length,3);g.app.dispose();
});
test('hidden and disabled choices are skipped, and child changes keep existing panel DOM',async()=>{
    const f=await fixture(), panel=f.window.document.getElementById('a');
    f.source.value.getNode('b').setAttr({disabled:true});await settle();
    f.tab('Alpha').dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();
    assert.equal(f.app.data.getItem('page'),'c');
    f.source.value.getNode('c').setAttr({hidden:true});await settle();
    assert.equal(f.app.data.getItem('page'),'a');assert.equal(f.window.document.getElementById('a'),panel);f.app.dispose();
});
test('onClose never leaks to DOM and later unactivated callback text cannot run',async()=>{
    const f=await fixture();const node=f.source.value.getNode('b');
    assert.equal(f.window.document.getElementById('b').hasAttribute('onClose'),false);
    node.setAttr({onClose:'return true'});await settle();
    // Call the same registered listener through a captured error to observe the rejection.
    const errors=[];f.window.addEventListener('error',event=>{errors.push(event.error);event.preventDefault();});
    f.events.length=0;f.close('Beta').click();await settle();
    assert.equal(errors.length,1);assert.match(errors[0].message,/inline code runs only as received/);
    assert.ok(f.source.value.getNode('b'));assert.equal(f.events.length,0);f.app.dispose();
});

test('presentation bindings and inactive tab metadata update without selection events or remounting',async()=>{
    const f=await fixture('tabContainer',{tabMode:'^mode',tabPosition:'^position'});
    const {app,source,element,window,events}=f;
    const field=window.document.getElementById('field'), control=field.control;
    control.value='A';control.dispatchEvent(new window.Event('input',{bubbles:true}));await settle();
    source.value.getNode('b').setAttr({icon:'^icon',badge:'^unread',badge_color:'^badgeColor'});
    app.data.setItem('icon','document');app.data.setItem('unread',3);app.data.setItem('badgeColor','crimson');await settle();
    const beta=element.shadowRoot.querySelector('[role=tab][title=Beta]');
    assert.equal(beta.querySelector('.badge').textContent,'3');assert.equal(beta.getAttribute('aria-label'),'Beta 3');
    assert.equal(beta.querySelector('.icon img').getAttribute('src'),new IconRegistry().resolve('document'));assert.equal(beta.querySelector('.badge').style.backgroundColor,'crimson');
    assert.equal(window.document.getElementById('b').hasAttribute('badge'),false);
    events.length=0;
    for (const mode of ['tabs','underline']) for (const position of ['top','bottom','left','right']) {
        app.data.setItem('mode',mode);app.data.setItem('position',position);await settle();
        assert.equal(element.control.dataset.mode,mode);assert.equal(element.control.dataset.position,position);
        assert.equal(element.tabStrip.getAttribute('aria-orientation'),['left','right'].includes(position)?'vertical':'horizontal');
        assert.equal(window.document.getElementById('field'),field);assert.equal(field.control,control);assert.equal(control.value,'A');
    }
    app.data.setItem('unread',0);await settle();assert.equal(beta.querySelector('.badge').hidden,false);assert.equal(beta.querySelector('.badge').textContent,'0');
    app.data.setItem('unread',null);await settle();assert.equal(beta.querySelector('.badge').hidden,true);
    app.data.setItem('unread','<b>new</b>');app.data.setItem('icon','bookmark');app.data.setItem('badgeColor','seagreen');await settle();
    assert.equal(beta.querySelector('.badge').textContent,'<b>new</b>');assert.equal(beta.querySelector('.badge b'),null);
    assert.equal(beta.querySelector('.icon img').getAttribute('src'),new IconRegistry().resolve('bookmark'));assert.equal(beta.querySelector('.badge').style.backgroundColor,'seagreen');
    assert.equal(events.length,0);assert.equal(app.data.getItem('page'),'a');assert.equal(app.data.getItem('name'),'Ada');
    f.tab('Alpha').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();assert.equal(events.length,0);
    f.tab('Alpha').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));await settle();assert.equal(app.data.getItem('page'),'b');
    assert.equal(element.shadowRoot.activeElement,beta);app.dispose();
});

test('keyboard traversal follows Source reorder and retains panel controls', async () => {
    const f = await fixture();
    const field = f.window.document.getElementById('field');
    f.source.value.move(2, 0);
    await settle();
    assert.deepEqual([...f.element.tabStrip.querySelectorAll('[role=tab]')].map(tab => tab.textContent), ['Gamma', 'Alpha', 'Beta']);
    f.tab('Alpha').dispatchEvent(new f.window.KeyboardEvent('keydown', {key: 'Home', bubbles: true}));
    await settle();
    assert.equal(f.app.data.getItem('page'), 'c');
    f.tab('Gamma').dispatchEvent(new f.window.KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
    await settle();
    assert.equal(f.app.data.getItem('page'), 'a');
    assert.equal(f.window.document.getElementById('field'), field);
    f.app.dispose();
});


test('tabAlign defaults to start and reactive alignment retains selection, drafts and events', async () => {
    const f = await fixture();
    try {
        assert.equal(f.element.parameters.tabAlign, 'start');
        f.source.setAttr({tabAlign: '^align', tabPosition: '^position'});
        const field = f.window.document.getElementById('field');
        field.control.value = 'Uncommitted draft';
        const tab = f.tab('Alpha');
        f.events.length = 0;
        for (const position of ['top', 'bottom', 'left', 'right']) {
            f.app.data.setItem('position', position);
            for (const align of ['center', 'end', 'start']) {
                f.app.data.setItem('align', align);
                await settle();
                assert.equal(f.element.control.dataset.align, align);
                assert.equal(f.window.document.getElementById('field'), field);
                assert.equal(field.control.value, 'Uncommitted draft');
                assert.equal(f.tab('Alpha'), tab);
                assert.equal(f.app.data.getItem('page'), 'a');
            }
        }
        assert.deepEqual(f.events, []);
        assert.throws(() => f.source.setAttr({tabAlign: 'middle'}), /tabAlign|enum|Invalid/i);
    } finally {
        f.app.dispose();
        f.window.close();
    }
});

test('child caption_color and tab_align end group tabs at the strip end and keep Source order for keys and selection', async () => {
    const f = await fixture('tabContainer', {tabMode:'^mode'});
    const {app, element, source, window, events} = f;
    window.HTMLDialogElement.prototype.show = function() { this.open = true; };
    window.HTMLDialogElement.prototype.close = function() { this.open = false; };
    try {
        const style = [...element.shadowRoot.querySelectorAll('style')].map(item => item.textContent).join('');
        assert.match(style, /\.tab-entry\[data-tab-align=end\]\{order:1\}/);
        assert.match(style, /nth-child\(1 of \[data-tab-align=end\]:not\(\[hidden\]\):not\(\[data-overflow\]\)\)\{margin-inline-start:auto\}/);
        app.data.setItem('captionColor', 'seagreen');
        const alpha = source.value.getNode('a');
        alpha.setAttr({tab_align:'end', caption_color:'^captionColor', detachable:true});
        await settle();
        const entry = name => f.tab(name).parentElement;
        const caption = name => f.tab(name).querySelector('.caption');
        assert.deepEqual([...element.tabStrip.querySelectorAll('[role=tab]')].map(tab => tab.textContent), ['Alpha', 'Beta', 'Gamma']);
        assert.equal(entry('Alpha').dataset.tabAlign, 'end');
        assert.equal(entry('Beta').hasAttribute('data-tab-align'), false);
        assert.equal(caption('Alpha').style.color, 'seagreen');
        assert.equal(caption('Beta').style.color, '');
        assert.equal(window.document.getElementById('a').hasAttribute('caption_color'), false);
        assert.equal(window.document.getElementById('a').hasAttribute('tabalign'), false);
        app.data.setItem('captionColor', 'goldenrod');
        await settle();
        assert.equal(caption('Alpha').style.color, 'goldenrod');
        assert.deepEqual(events.map(event => event.topic), ['selected']);
        f.tab('Alpha').dispatchEvent(new window.KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
        await settle();
        assert.equal(app.data.getItem('page'), 'b');
        f.tab('Beta').dispatchEvent(new window.KeyboardEvent('keydown', {key:'Home', bubbles:true}));
        await settle();
        assert.equal(app.data.getItem('page'), 'a');
        // Shift+Enter on a tab does nothing: a drag of the title detaches the panel.
        f.tab('Alpha').dispatchEvent(new window.KeyboardEvent('keydown', {key:'Enter', shiftKey:true}));
        await settle();
        assert.equal(element.shadowRoot.querySelectorAll('dialog[open]').length, 0);
        dragTabOut(window, f.tab('Alpha'));
        await settle();
        assert.equal(element.shadowRoot.querySelectorAll('dialog[open]').length, 1);
        assert.equal(app.data.getItem('page'), 'b');
        element.shadowRoot.querySelector('[aria-label="Close window"]').click();
        await settle();
        assert.equal(app.data.getItem('page'), 'a');
        assert.equal(entry('Alpha').dataset.tabAlign, 'end');
        assert.equal(caption('Alpha').style.color, 'goldenrod');
        app.data.setItem('mode', 'tabBar');
        await settle();
        assert.ok(element.shadowRoot.querySelector('gramlot-tab-bar'));
        assert.equal(entry('Alpha').dataset.tabAlign, 'end');
        assert.equal(caption('Alpha').style.color, 'goldenrod');
        alpha.setAttr({tab_align:'start', caption_color:null});
        await settle();
        assert.equal(entry('Alpha').hasAttribute('data-tab-align'), false);
        assert.equal(caption('Alpha').style.color, '');
        assert.throws(() => alpha.setAttr({tab_align:'center'}), /tab_align|enum|Invalid/i);
    } finally {
        app.dispose();
        window.close();
    }
});

test('tab label handles drag, cancellation, dynamic eligibility and Source removal', async () => {
    const f=await fixture(), {app,element,source,window}=f;
    window.HTMLDialogElement.prototype.show=function(){this.open=true;};
    window.HTMLDialogElement.prototype.close=function(){this.open=false;};
    const child=source.value.getNode('a'); child.setAttr({detachable:true}); await settle();
    const button=f.tab('Alpha');
    assert.equal(element.shadowRoot.querySelector('.panel-tools'), null);
    assert.equal(button.hasAttribute('aria-keyshortcuts'), false);
    assert.equal(button.title, 'Alpha · Drag out to detach');
    let capture=null;
    button.setPointerCapture=id=>{capture=id;};button.hasPointerCapture=id=>capture===id;
    button.releasePointerCapture=()=>{capture=null;};
    const pointer=(type,x,y)=>{
        const event=new window.MouseEvent(type,{button:0,clientX:x,clientY:y,bubbles:true});
        Object.defineProperties(event,{pointerId:{value:1}, isPrimary:{value:true}});button.dispatchEvent(event);
    };
    const detach=()=>{pointer('pointerdown',30,20);pointer('pointerup',300,180);button.dispatchEvent(new window.MouseEvent('click',{detail:1}));};
    pointer('pointerdown',30,20);pointer('pointercancel',100,100);pointer('pointerup',100,100);await settle();
    assert.equal(element.shadowRoot.querySelector('dialog'),null);
    detach();await settle();
    assert.equal(element.shadowRoot.querySelectorAll('dialog[open]').length,1);
    assert.equal(app.data.getItem('page'),'b');
    assert.equal(button.title,'Alpha');
    element.shadowRoot.querySelector('[aria-label="Close window"]').click();await settle();
    assert.equal(button.title,'Alpha · Drag out to detach');
    detach();await settle();
    assert.equal(app.src.renderer.elements.get(window.document.getElementById('a')).node,child);
    child.setAttr({title:'Updated'});await settle();
    assert.equal(element.shadowRoot.querySelector('dialog').getAttribute('aria-label'),'Updated');
    child.setAttr({hidden:true});await settle();
    assert.equal(element.shadowRoot.querySelector('dialog'),null);
    child.setAttr({hidden:false});await settle();
    detach();await settle();
    child.setAttr({detachable:false});await settle();
    assert.equal(element.shadowRoot.querySelector('dialog'),null);
    child.setAttr({detachable:true});await settle();
    detach();await settle();
    source.value.popNode('a');await settle();
    assert.equal(element.shadowRoot.querySelector('dialog'),null);
    assert.equal(window.document.getElementById('field'),null);
    app.dispose();window.close();
});

test('switching to tabBar retains panel identity, close veto and selection bindings', async () => {
    const f = await fixture('tabContainer', {tabMode:'^mode'});
    try {
        const draft = f.window.document.getElementById('field');
        f.app.data.setItem('mode','tabBar');
        await settle();
        const bar = f.element.shadowRoot.querySelector('gramlot-tab-bar');
        assert.ok(bar);
        assert.equal(bar.hasAttribute('inert'),false);
        f.tab('Beta').click();
        f.close('Beta').click();
        await settle();
        assert.equal(f.app.data.getItem('page'),'b');
        assert.ok(f.source.value.getNode('b'));
        f.app.data.setItem('mode','underline');
        await settle();
        assert.equal(f.element.shadowRoot.querySelector('gramlot-tab-bar'),null);
        assert.equal(f.window.document.getElementById('field'),draft);
        assert.equal(f.tab('Beta').getAttribute('aria-selected'),'true');
    } finally { f.app.dispose(); }
});

test('Shift + drag of a tab title opens the page of the panel in a separate browser window', async () => {
    for (const tabMode of ['tabs', 'tabBar']) {
        const {window} = new JSDOM('<main id="gramlot-root"></main>', {url: 'https://pages.test/start/'}); layoutWindow(window);
        window.HTMLElement.prototype.showPopover = function() {};
        window.HTMLElement.prototype.hidePopover = function() {};
        window.HTMLDialogElement.prototype.show = function() { this.open = true; };
        window.HTMLDialogElement.prototype.close = function() { this.open = false; };
        const app = new Gramlot({document: window.document, transport: false, collections: [layout, inputs]});
        const b = new GramlotBuilder(null, {collections: [layout, inputs]});
        app.data.setItem('page', 'a');
        const container = b.root.tabContainer({id: 'pages', selectedPage: '^page', tabMode});
        container.contentPane({id: 'a', pageName: 'a', title: 'Alpha', detachable: true}).iframe({id: 'frame-a', src: '/one/', lazy: false});
        container.contentPane({id: 'b', pageName: 'b', title: 'Beta', detachable: true}).p('No page');
        container.contentPane({id: 'c', pageName: 'c', title: 'Gamma', detachable: true}).iframe({id: 'frame-c'});
        app.src.startSource(b.toTytx());
        await settle();
        const element = window.document.getElementById('pages');
        const opened = [];
        window.open = (...args) => { opened.push(args); return null; };
        const drag = (name, shiftKey) => {
            const button = [...element.shadowRoot.querySelectorAll('[role=tab]')].find(el => el.textContent === name);
            let capture = null;
            button.setPointerCapture = id => { capture = id; }; button.hasPointerCapture = id => capture === id;
            button.releasePointerCapture = () => { capture = null; };
            for (const [type, x, y] of [['pointerdown', 30, 20], ['pointermove', 200, 120], ['pointerup', 300, 180]]) {
                const event = new window.MouseEvent(type, {button: 0, clientX: x, clientY: y, bubbles: true, composed: true, shiftKey});
                Object.defineProperties(event, {pointerId: {value: 1}, isPrimary: {value: true}});
                button.dispatchEvent(event);
            }
        };
        const windows = () => element.shadowRoot.querySelectorAll('dialog[open]').length;
        // Shift: the page of the iframe opens in a browser window; the panel stays in its tab.
        drag('Alpha', true); await settle();
        assert.deepEqual(opened.map(([url, target]) => [url, target]), [['https://pages.test/one/', '_blank']], tabMode);
        assert.match(opened[0][2], /^popup,width=\d+,height=\d+$/);
        assert.equal(windows(), 0, tabMode);
        assert.equal(app.data.getItem('page'), 'a');
        // A panel with no iframe, or with an iframe that has no page: the window inside the page.
        drag('Beta', true); await settle();
        assert.equal(opened.length, 1);
        assert.equal(windows(), 1, tabMode);
        drag('Gamma', true); await settle();
        assert.equal(opened.length, 1);
        assert.equal(windows(), 2, tabMode);
        // With no Shift the drag gives the window inside the page.
        drag('Alpha', false); await settle();
        assert.equal(opened.length, 1);
        assert.equal(windows(), 3, tabMode);
        app.dispose(); window.close();
    }
});

test('reloadable reloads only the requested iframe without selecting or closing the tab', async () => {
    for (const tabMode of ['tabs','underline','tabBar']) {
        const {window} = new JSDOM('<main id="gramlot-root"></main>', {url:'https://pages.test/'});
        layoutWindow(window);
        window.HTMLElement.prototype.scrollIntoView = function() {};
        const app = new Gramlot({document:window.document, transport:false, collections:[layout]});
        try {
            const b = new GramlotBuilder(null, {collections:[layout]});
            app.data.setItem('page','notes');
            app.data.setItem('enabled',true);
            const tabs = b.root.tabContainer({id:'pages', selectedPage:'^page', tabMode});
            tabs.contentPane({title:'Notes', pageName:'notes'}).p('Keep me');
            tabs.contentPane({title:'Lazy',pageName:'lazy',reloadable:true}).iframe({src:'/waiting',id:'waiting'});
            tabs.contentPane({title:'Ticket', pageName:'ticket', reloadable:'^enabled',closable:true})
                .iframe({src:'/ticket',id:'ticket',lazy:false});
            app.src.startSource(b.toTytx());
            await settle();
            const strip = window.document.getElementById('pages').shadowRoot;
            const frame = window.document.getElementById('ticket');
            const reload = strip.querySelector('[aria-label="Reload Ticket"]');
            assert.ok(reload);
            assert.equal(reload.nextElementSibling.getAttribute('role'),'tab');
            assert.ok(strip.querySelector('[aria-label="Close Ticket"]'));
            assert.equal(strip.querySelector('[aria-label="Reload Notes"]'),null);
            const lazy = strip.querySelector('[aria-label="Reload Lazy"]');
            assert.equal(lazy.disabled, true);
            const waiting = window.document.getElementById('waiting');
            waiting.setAttribute('src','/waiting');
            waiting.dispatchEvent(new window.Event('load'));
            assert.equal(lazy.disabled, false);
            const observer = new window.MutationObserver(() => {});
            observer.observe(frame,{attributes:true,attributeFilter:['src']});
            reload.click();
            assert.equal(observer.takeRecords().length,1);
            assert.equal(frame.getAttribute('src'),'/ticket');
            assert.equal(app.data.getItem('page'),'notes');
            assert.equal(window.document.getElementById('ticket'),frame);
            observer.disconnect();
            app.data.setItem('enabled',false);
            await settle();
            assert.equal(reload.hidden,true);
        } finally {app.dispose();window.close();}
    }
});
