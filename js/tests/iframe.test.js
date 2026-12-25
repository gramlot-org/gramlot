import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {layoutWindow} from './helpers/layout-window.js';

function mount(t, build, sourceLanguage = null) {
    const {window} = new JSDOM('<main></main>', {url: sourceLanguage ? 'https://example.test/?lang=zh' : 'https://example.test/'});
    const layout = layoutWindow(window);
    const app = new Gramlot({element: window.document.querySelector('main'), sourceLanguage, transport: false});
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

test('managed frame language preserves explicit choices and unrelated URL fields', t => {
    const {app, layout, frames} = mount(t, root => {
        root.div({datapath:'local'}).iframe({src:'^.url', src_wrapper:'data,gallery'});
        root.iframe({src:'/child?lang=de#one', lazy:false});
        root.iframe({src:'/child', src_lang:'ar', lazy:false});
        root.iframe({src:'https://other.test/child', lazy:false});
        root.html_iframe({src:'/native'});
    }, 'en');
    const [lazy, explicit, parameter, external, native] = frames;
    app.data.setItem('local.url', '/lesson?q=a%20b#part');
    assert.equal(lazy.hasAttribute('src'), false);
    layout.resize(lazy, 400, 300);
    assert.equal(lazy.getAttribute('src'), '/lesson?q=a%20b&wrapper=data,gallery&lang=zh#part');
    app.data.setItem('local.url', '/next?lang=it#note');
    assert.equal(lazy.getAttribute('src'), '/next?lang=it&wrapper=data,gallery#note');
    assert.equal(explicit.getAttribute('src'), '/child?lang=de#one');
    assert.equal(parameter.getAttribute('src'), '/child?lang=ar');
    assert.equal(external.getAttribute('src'), 'https://other.test/child');
    assert.equal(native.getAttribute('src'), '/native');
});

test('language selection falls through saved preference, browser and package language', async () => {
    const {languageSelector} = await import('../src/language-selector.js');
    for (const [url, saved, browser, expected] of [
        ['?lang=de', 'fr', 'it-IT', 'de'],
        ['', 'fr', 'it-IT', 'fr'],
        ['', null, 'it-IT', 'it'],
        ['', null, 'ja-JP', 'es'],
        ['?lang=ar', 'fr', 'it-IT', 'ar'],
    ]) {
        const {window} = new JSDOM('', {url:'https://example.test/' + url});
        if (saved) window.localStorage.setItem('gramlot.language', saved);
        Object.defineProperties(window.navigator, {languages:{value:[browser]}, language:{value:browser}});
        const app = {data:{setItem(key,value) {
            assert.equal(key, '_gramlot.language');
            assert.equal(value, expected);
        }}};
        app.languageSelector = languageSelector(app, window, 'es');
        app.languageSelector.mount();
        assert.equal(window.document.documentElement.lang, expected);
        assert.equal(window.document.documentElement.dir, expected === 'ar' ? 'rtl' : 'ltr');
        assert.equal(window.localStorage.getItem('gramlot.language'), saved);
        window.close();
    }
});
