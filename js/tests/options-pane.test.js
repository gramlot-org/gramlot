import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, OptionsPane} from '../src/index.js';
import tree from '../src/components/tree.js';
import layout from '../src/components/layout.js';
import {layoutWindow} from './helpers/layout-window.js';

const collections = [tree, layout];
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('OptionsPane validates paths before adding a panel', () => {
    const b = new GramlotBuilder(null, {collections});
    const options = new OptionsPane(b.root, {datapath:'one', title:'Settings'});
    options.section('general', 'General');
    for (const path of ['missing.child', 'general', 'a..b', '#0', '.root']) {
        assert.throws(() => options.section(path, 'Invalid'), /section/);
    }
});

test('OptionsPane accepts only a boolean toolbar and rejects tools on a bare pane', () => {
    const b = new GramlotBuilder(null, {collections});
    const config = {datapath:'one', title:'Settings'};
    assert.throws(() => new OptionsPane(b.root, {...config, toolbar:'false'}), /boolean/);
    const bare = new OptionsPane(b.root, {...config, toolbar:false});
    assert.throws(() => bare.section('general','General',{tools:bar => bar.spacer({flex:1})}), /toolbar/);
    const enabled = new OptionsPane(b.root, {...config, datapath:'two', toolbar:true});
    let calls = 0;
    enabled.section('general','General',{tools:bar => {
        calls++;
        bar.menuline({caption:'Clear', action:"this.SET('.draft', '')"});
    }});
    assert.equal(calls, 1);
});

test('OptionsPane keeps nested paths, editors and selection local to each instance', async t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    window.HTMLElement.prototype.scrollIntoView = function () {};
    const app = new Gramlot({document:window.document, transport:false, collections});
    t.after(() => {app.dispose(); window.close();});
    const b = new GramlotBuilder(null, {collections});
    for (const name of ['one', 'two']) {
        const options = new OptionsPane(b.root, {datapath:name, title:name});
        options.section('general', 'General').input({value:'^.draft'});
        options.section('connections', 'Connections').p('Server');
        options.section('connections.proxy', 'Proxy').p('Proxy host');
    }
    app.src.startSource(b.toTytx());
    await settle();
    const [first, second] = window.document.querySelectorAll('gramlot-tree');
    const active = tree => tree.shadowRoot.querySelector('[aria-selected=true]').dataset.path;
    assert.equal(active(first), 'general');
    app.data.setItem('one.selectedPath', 'connections.proxy');
    await settle();
    assert.equal(active(first), 'connections.proxy');
    assert.equal(active(second), 'general');
    first.shadowRoot.querySelector('[data-path="connections"] > .row').click();
    await settle();
    assert.equal(app.data.getItem('one.selectedPath'), 'connections');
    assert.equal(app.data.getItem('two.selectedPath'), 'general');
});
