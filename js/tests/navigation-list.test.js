import recipes from '../authoring/buttons.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import {NavigationList} from '../src/components/buttons.js';

// jsdom has no layout and no native keyboard click: navigation-list.browser.mjs checks both.
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

async function mount(t, author, logic) {
    const {window} = new JSDOM('<main></main>', {url:'https://example.test/list'});
    const app = new Gramlot({element:window.document.querySelector('main'), transport:false});
    t.after(() => { app.dispose(); window.close(); });
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', error => errors.push(error.message));
    if (logic) app.src.logicRegistry.register(logic, {group:null, resource:'/test_aux.js'});
    const builder = new GramlotBuilder();
    author(builder.root, app.data);
    app.src.startSource(builder.toTytx());
    await settle();
    const host = (id = 'list') => window.document.getElementById(id);
    const rows = id => [...host(id).shadowRoot.querySelectorAll('button')];
    const titles = id => rows(id).map(row => row.querySelector('.title').textContent);
    return {app, window, errors, host, rows, titles};
}

function tools() {
    const bag = new Bag();
    bag.setItem('editor', null, {title:'Page editor', description:'Change a page', icon:'edit', icon_color:'#2f6fde'});
    bag.setItem('data', null, {title:'Data browser', icon:'database'});
    bag.setItem('help', null, {title:'Help'});
    return bag;
}

test('rows show the Bag items in order with their text, icon and accent color', async t => {
    const {rows, titles, host, errors} = await mount(t, (root, data) => {
        data.setItem('tools', tools());
        root.navigationList({id:'list', storepath:'tools', aria_label:'Tools'});
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(titles(), ['Page editor', 'Data browser', 'Help']);
    const [editor, database, help] = rows();
    const named = (row, name) => host().shadowRoot.getElementById(row.getAttribute(name))?.textContent;
    assert.equal(named(editor, 'aria-labelledby'), 'Page editor');
    assert.equal(named(editor, 'aria-describedby'), 'Change a page');
    assert.equal(database.hasAttribute('aria-describedby'), false);
    assert.equal(database.querySelector('.description').hidden, true);
    assert.equal(editor.querySelector('.tile').style.getPropertyValue('--_accent'), '#2f6fde');
    assert.equal(database.querySelector('.tile').style.getPropertyValue('--_accent'), '');
    assert.ok(editor.querySelector('.icon img'));
    assert.ok(help.querySelector('.tile').classList.contains('no-icon'));
    assert.equal(host().shadowRoot.querySelector('ul').getAttribute('aria-label'), 'Tools');
    assert.ok(rows().every(row => row.type === 'button' && row.querySelector('.chevron')));
});

test('Data changes keep the row elements and the focus', async t => {
    const {app, rows, titles, host, errors} = await mount(t, (root, data) => {
        data.setItem('tools', tools());
        root.navigationList({id:'list', storepath:'tools'});
    });
    const [editor] = rows();
    editor.focus();
    app.data.getItem('tools').getNode('editor').setAttr({title:'Editor'});
    app.data.getItem('tools').popNode('data');
    await settle();
    assert.deepEqual(titles(), ['Editor', 'Help']);
    assert.equal(rows()[0], editor);
    const reordered = new Bag();
    for (const [key, title] of [['help', 'Help'], ['new', 'New'], ['editor', 'Editor']]) reordered.setItem(key, null, {title});
    app.data.setItem('tools', reordered);
    await settle();
    assert.deepEqual(titles(), ['Help', 'New', 'Editor']);
    assert.equal(rows()[2], editor);
    assert.equal(host().shadowRoot.activeElement, editor);
    app.data.setItem('tools', null);
    await settle();
    assert.deepEqual(titles(), []);
    assert.deepEqual(errors, []);
});

test('each activation runs the action once, also on the same row', async t => {
    const {app, rows, window, errors} = await mount(t, (root, data) => {
        data.setItem('launcher.tools', tools());
        data.setItem('launcher.count', 0);
        root.div({datapath:'launcher'}).navigationList({id:'list', storepath:'.tools', target:'page',
            action:"this.SET('.count', this.GET('.count') + 1); this.SET('.last', [path, item.getAttr('title'), target, event.type].join())"});
    });
    rows()[1].click();
    assert.equal(app.data.getItem('launcher.count'), 1);
    assert.equal(app.data.getItem('launcher.last'), 'data,Data browser,page,click');
    rows()[1].click();
    assert.equal(app.data.getItem('launcher.count'), 2);
    const key = repeat => rows()[0].dispatchEvent(new window.KeyboardEvent('keydown', {key:'Enter', repeat, cancelable:true, bubbles:true}));
    assert.equal(key(false), true);
    assert.equal(key(true), false, 'a held Enter key does not repeat the native click');
    assert.deepEqual(errors, []);
});

test('a named Logic method receives the item after the selection is written', async t => {
    const calls = [];
    class Logic {
        openTool(node, {item, path, event}) { calls.push([path, item.getAttr('title'), event.type, node.GET('chosen')]); }
    }
    const {rows, errors} = await mount(t, (root, data) => {
        data.setItem('tools', tools());
        root.navigationList({id:'list', storepath:'tools', selectedPath:'^chosen', action:'openTool'});
    }, Logic);
    rows()[2].click();
    assert.deepEqual(calls, [['help', 'Help', 'click', 'help']]);
    assert.deepEqual(errors, []);
});

test('two lists keep independent two-way selections', async t => {
    const {app, rows, errors} = await mount(t, (root, data) => {
        data.setItem('first.items', tools());
        const sections = new Bag();
        sections.setItem('account', null, {title:'Account'});
        sections.setItem('region', null, {title:'Region'});
        data.setItem('second.items', sections);
        data.setItem('second.section', 'account');
        for (const name of ['first', 'second'])
            root.div({datapath:name}).navigationList({id:name, storepath:'.items', selectedPath:'^.section'});
    });
    const current = id => rows(id).map(row => row.getAttribute('aria-current'));
    assert.deepEqual(current('second'), ['true', null]);
    rows('second')[1].click();
    await settle();
    assert.equal(app.data.getItem('second.section'), 'region');
    assert.deepEqual(current('second'), [null, 'true']);
    assert.deepEqual(current('first'), [null, null, null]);
    app.data.setItem('second.section', 'account');
    await settle();
    assert.deepEqual(current('second'), ['true', null]);
    assert.deepEqual(errors, []);
});

test('invalid items and stores report an error', async t => {
    const {app, errors} = await mount(t, (root, data) => {
        const items = new Bag();
        items.setItem('broken', null, {icon:'edit'});
        data.setItem('items', items);
        root.navigationList({id:'list', storepath:'items'});
    });
    assert.match(errors.join(), /'broken' requires a title/);
    app.data.setItem('items', 'text');
    await settle();
    assert.match(errors.at(-1), /must resolve to a Bag/);
    assert.throws(() => new GramlotBuilder().root.navigationList({}), /storepath/);
});

test('an action text from Data is refused', () => {
    const builder = new GramlotBuilder();
    builder.root.navigationList({storepath:'items', action:'^.code'});
    const node = builder.source.getNodes()[0];
    assert.throws(() => node.activateCode(), /inline code/);
});

test('the catalogue examples build', async t => {
    for (const example of recipes.navigationList.examples) {
        const {window, errors} = await mount(t, root => example.build(root.div({datapath:'example'})));
        const list = window.document.querySelector('gramlot-navigation-list');
        assert.equal(list.shadowRoot.querySelectorAll('button').length, 2, example.title);
        assert.deepEqual(errors, []);
    }
});
