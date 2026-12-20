import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {layoutWindow} from './helpers/layout-window.js';
import {GramlotBuilder, Bag} from '../src/index.js';
import {installEmbedded} from '../src/embedded.js';
import {writeGrmlt} from '../src/documents.js';

const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture(data = null) {
    const builder = new GramlotBuilder();
    const root = builder.root.div({node_label:'pageRoot'});
    root.input({value:'^.width', default:30, type:'range', min:10, max:70});
    return writeGrmlt(builder.wireSource(), data);
}
function setup(t, html, fetch, names = 'inputs') {
    const {window} = new JSDOM(html, {url:'https://example.test/recipe/'});
    layoutWindow(window);
    const {document} = window;
    const errors = [];
    document.addEventListener('error', event => errors.push(event.detail), true);
    const requests = t.mock.method(globalThis, 'fetch', fetch);
    const app = installEmbedded(document, names);
    t.after(() => {window.close(); app.dispose();});
    return {window, document, app, errors, requests};
}
const block = path => '<gramlot-grmlt src="pan.grmlt" datapath="'+path+'"><p>Recipe</p></gramlot-grmlt>';
const slider = '<gramlot-horizontal-slider min="10" max="70" step="1" default="30" lbl="Width" datapath="pan" value="^.width"></gramlot-horizontal-slider>';

test('host control and document share Data in both directions, another scope stays independent', async t => {
    const {window, document, errors, requests, app} = setup(t, slider+block('pan')+block('other'), async () => new Response(fixture()));
    await settle();
    assert.deepEqual(errors, []);
    assert.ok(app.getCollection('tree'));
    assert.equal(document.querySelector('meta[name=viewport]'), null);
    assert.equal(requests.mock.callCount(), 1);
    const [url, options] = requests.mock.calls[0].arguments;
    assert.equal(url.href, 'https://example.test/recipe/pan.grmlt');
    assert.equal(options.redirect, 'error');
    const control = document.querySelector('gramlot-horizontal-slider').control;
    const [one, two] = document.querySelectorAll('gramlot-grmlt input');
    assert.equal(control.min, '10');
    assert.equal(control.value, '30');
    assert.equal(document.querySelector('p').hidden, true);
    control.value = '40';
    control.dispatchEvent(new window.Event('change',{bubbles:true}));
    assert.equal(one.value, '40');
    assert.equal(two.value, '30');
    one.value = '50';
    one.dispatchEvent(new window.Event('change',{bubbles:true}));
    assert.equal(control.value, '50');
});

test('dynamic controls use the existing host and release their Source on detach', async t => {
    const {window,document,app,errors} = setup(t, '<main></main>', () => assert.fail());
    const main = document.querySelector('main');
    const branches = app.src.source.getItem('main');
    main.innerHTML = slider+'<gramlot-vertical-slider lbl="Height" min="10" max="70" value="^.height" default="20" datapath="pan"></gramlot-vertical-slider>'+
        '<gramlot-textbox value="^.name" datapath="pan" default="Pizza" lbl="Recipe"></gramlot-textbox>';
    const [horizontal,vertical,textbox] = main.children;
    for (let i=0; i<3; i++) {
        await settle();
        assert.deepEqual(errors, []);
        assert.equal(branches.length,3);
        assert.equal(horizontal.control.value, '30');
        assert.equal(vertical.control.getAttribute('aria-orientation'),'vertical');
        assert.equal(textbox.control.getAttribute('aria-label'),'Recipe');
        assert.equal(textbox.control.value, 'Pizza');
        textbox.control.value = 'Pasta';
        textbox.control.dispatchEvent(new window.Event('change',{bubbles:true}));
        assert.equal(app.data.getItem('pan.name'),'Pasta');
        app.data.setItem('pan.name', 'Pizza');
        main.remove();
        await settle();
        assert.equal(branches.length,0);
        assert.equal(main.children.length,3);
        document.body.append(main);
    }
    await settle();
    horizontal.remove();
    await settle();
    assert.equal(branches.length,2);
});

test('same-origin and document checks preserve fallback or the previous branch', async t => {
    const {document,app,requests,errors} = setup(t,block('one'), async url => {
        if (url.pathname.endsWith('pan.grmlt')) return new Response('missing',{status:404});
        if (url.pathname.endsWith('bad.grmlt')) return new Response('bad document');
        if (url.pathname.endsWith('data.grmlt')) return new Response(fixture(new Bag()));
        if (url.pathname.endsWith('root.grmlt')) return new Response(writeGrmlt(new GramlotBuilder().wireSource()));
        return new Response(fixture());
    },null);
    const tag = document.querySelector('gramlot-grmlt');
    await settle();
    assert.match(errors[0],/404/);
    assert.equal(tag.querySelector('p').hidden,false);
    tag.setAttribute('src','https://other.test/x.grmlt');
    tag.setAttribute('src','other.html');
    tag.setAttribute('datapath','bad.path');
    assert.equal(requests.mock.callCount(),1);
    tag.setAttribute('src','ok.grmlt');
    tag.setAttribute('datapath','newPath');
    await settle();
    const previous = tag.querySelector('input');
    assert.ok(previous);
    assert.equal(app.data.getItem('newPath.width'),30);
    for (const name of ['bad','root','data']) {
        tag.setAttribute('src',name+'.grmlt');
        await settle();
        assert.equal(tag.getAttribute('data-status'),'error');
        assert.equal(tag.querySelector('input'),previous);
        assert.equal(app.src.source.getItem('main').length,1);
    }
    tag.remove();
    assert.equal(app.src.source.getItem('main').length,0);
    assert.equal(tag.querySelector('p').hidden,false);
});

test('a late response cannot replace a newer document or resurrect a removed block', async t => {
    const pending = [];
    const {document,app,errors} = setup(t,block('one')+block('two'), (url,{signal}) =>
        new Promise(resolve => pending.push({signal, resolve})),null);
    const [one,two] = document.querySelectorAll('gramlot-grmlt');
    one.setAttribute('src','new.grmlt');
    assert.equal(pending[0].signal.aborted,false);
    two.remove();
    assert.equal(pending[0].signal.aborted,true);
    pending[1].resolve(new Response(fixture()));
    await settle();
    const current = one.querySelector('input');
    assert.ok(current);
    pending[0].resolve(new Response('invalid'));
    await settle();
    assert.equal(one.querySelector('input'),current);
    assert.deepEqual(errors,[]);
    const branches = app.src.source.getItem('main');
    for (let i=0;i<20;i++) {
        one.setAttribute('datapath','scope'+i);
        await settle();
        assert.equal(branches.length,1);
        assert.equal(one.querySelectorAll('input').length,1);
    }
    assert.equal(pending.length,2);
    one.remove();
    assert.equal(branches.length,0);
    assert.deepEqual(errors,[]);
});

test('standalone controls project literals and expose changes to the site without fetching', async t => {
    const {document,window,errors,requests} = setup(t,
        '<gramlot-horizontal-slider min="10" max="70" value="35" lbl="Width"></gramlot-horizontal-slider>'+
        '<gramlot-textbox value="Test" lbl="Title"></gramlot-textbox>', () => assert.fail());
    const slider = document.querySelector('gramlot-horizontal-slider');
    assert.deepEqual(errors,[]);
    assert.equal(slider.control.value,'35');
    assert.equal(document.querySelector('gramlot-textbox').control.value,'Test');
    let changes = 0;
    slider.addEventListener('change', () => changes++);
    slider.control.value = '50';
    slider.control.dispatchEvent(new window.Event('change',{bubbles:true}));
    assert.equal(changes,1);
    assert.equal(requests.mock.callCount(),0);
});
