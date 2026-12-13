import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {layoutWindow} from './helpers/layout-window.js';

function mount(t, build) {
    const {window} = new JSDOM('<main></main>', {url: 'https://example.test/'});
    const layout = layoutWindow(window);
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    t.after(() => { app.dispose(); window.close(); });
    const builder = new GramlotBuilder();
    build(builder.root);
    app.src.startSource(builder.toTytx());
    return {app, window, layout, frames: [...window.document.querySelectorAll('iframe')]};
}

test('only managed frames defer navigation and enroll in the family', t => {
    const {app, layout, frames: [lazy, eager, native]} = mount(t, root => {
        const pane = root.div({datapath:'local'});
        pane.iframe({src:'^.url', src_wrapper:'^.mode', onStarted:"this.FIRE('.ready')"});
        pane.iframe({src:'/eager', lazy:false});
        pane.html_iframe({src:'/native'});
    });
    assert.equal(app.dom.getBaseSourceNode(native).nodeTag, 'html_iframe');
    assert.equal(eager.getAttribute('src'), '/eager');
    assert.equal(native.getAttribute('src'), '/native');
    assert.throws(() => app.publish({iframe:app.dom.getBaseSourceNode(native), topic:'test'}), /active Gramlot iframe/);
    assert.equal(eager.hasAttribute('lazy'), false);
    assert.equal(lazy.hasAttribute('onStarted'), false);
    app.data.setItem('local.url', '/first');
    layout.resize(lazy, 0, 0);
    app.data.setItem('local.url', '/latest');
    app.data.setItem('local.mode', 'data');
    assert.equal(lazy.hasAttribute('src'), false);
    layout.resize(lazy, 500, 300);
    assert.equal(lazy.getAttribute('src'), '/latest?wrapper=data');
    assert.ok(!layout.observers.some(observer => observer.targets.has(lazy)));
    app.data.setItem('local.mode', 'gallery');
    assert.equal(lazy.getAttribute('src'), '/latest?wrapper=gallery');
});

test('a waiting frame can become eager or be removed, and srcdoc stays sandboxed', t => {
    const {app, layout, frames: [frame, removed, native]} = mount(t, root => {
        root.iframe({srcdoc:'^doc', lazy:'^wait'});
        root.iframe({src:'/removed'});
        root.html_iframe({srcdoc:'^doc'});
    });
    app.data.setItem('doc', '<p>Text</p>');
    for (const f of [frame, native]) assert.equal(f.getAttribute('sandbox'), '');
    assert.equal(native.getAttribute('srcdoc'), '<p>Text</p>');
    assert.equal(frame.hasAttribute('srcdoc'), false);
    app.data.setItem('wait', false);
    assert.equal(frame.getAttribute('srcdoc'), '<p>Text</p>');
    const node = app.dom.getBaseSourceNode(removed);
    node.parentBag.popNode(node.label);
    layout.resize(removed, 640, 400);
    assert.equal(removed.hasAttribute('src'), false);
    assert.ok(!layout.observers.some(observer => observer.targets.has(removed) || observer.targets.has(frame)));
});

test('native frames reject managed attributes and managed hooks cannot be supplied by Data', t => {
    for (const key of ['onStarted', 'lazy', 'publish_paths', 'copy_paths', 'src_wrapper']) {
        assert.throws(() => new GramlotBuilder().root.html_iframe({[key]:'x'}), /plain HTML iframe/);
    }
    assert.throws(() => mount(t, root => root.iframe({onStarted:'^code'})), /inline code/);
});
