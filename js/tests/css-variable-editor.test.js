import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {bundledCollections} from '../src/bundled-collections.js';
import {layoutWindow} from './helpers/layout-window.js';

test('system editors have one catalog owner and accept independent literal and bound filters', async t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {url:'https://example.test/'});
    layoutWindow(window);
    window.matchMedia = () => ({matches:false,addEventListener(){},removeEventListener(){}});
    const options = {collections:bundledCollections};
    const app = new Gramlot({...options, document:window.document, transport:false});
    t.after(() => {app.dispose();window.close();});
    const owners = name => bundledCollections.filter(c => c.components.some(item => item.name === name)).map(c => c.name);
    for (const name of ['multiValueEditor','bagNodeEditor','bagEditor','cssVariableEditor']) assert.deepEqual(owners(name),['systools']);

    const style = window.document.documentElement.style;
    const keys = ['--test-border','--test-text'];
    style.setProperty(keys[0],'1px');
    style.setProperty(keys[1],'white');
    const builder = new GramlotBuilder(null,options);
    const pane = builder.root.div({datapath:'demo'});
    pane.cssVariableEditor({id:'all'});
    pane.cssVariableEditor({id:'one',variables:[keys[0]]});
    pane.cssVariableEditor({id:'bound',variables:'^.names'});
    app.data.setItem('demo.names',[]);
    app.src.startSource(builder.toTytx());
    const rows = id => {
        const node = app.dom.getBaseSourceNode(window.document.getElementById(id));
        return node.data.getItem(node.workspaceDatapath+'.rows').getNodes().map(row => row.label);
    };
    assert.deepEqual(rows('all').filter(name=>keys.includes(name)).sort(),keys);
    assert.deepEqual(rows('one'),[keys[0]]);
    assert.deepEqual(rows('bound'),[]);
    app.data.setItem('demo.names',[keys[1]]);
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.deepEqual(rows('bound'),[keys[1]]);
    assert.deepEqual(rows('one'),[keys[0]]);
    app.data.setItem('demo.names',[]);
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.deepEqual(rows('bound'),[]);
});
