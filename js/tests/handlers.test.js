/** `Gramlot` keeps lifecycle, Data and the four proxies; every themed member lives in its handler. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, Handler, SourceHandler, RpcHandler, DomHandler, UtilitiesHandler, GramlotBuilder,
    GramlotRenderer, InOut, DeviceHandler, DevHandler} from '../src/index.js';

function page() {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    return new Gramlot({document: window.document, transport: false});
}

test('a Gramlot instance has lifecycle, Data, formatting context, the server adapter and the four proxies as own members', () => {
    const app = page();
    assert.equal(Object.getOwnPropertyDescriptor(app, '_subscriptions').enumerable, false);
    for (const name of ['publish', 'subscribe', 'unsubscribe']) assert.equal(typeof app[name], 'function');
    assert.equal(app.subscriptions, undefined);
    assert.deepEqual(Object.keys(app).sort(),
        ['abort', 'capabilities', 'commands', 'data', 'dev', 'dom', 'dvc', 'languageSelector', 'locale', 'logic', 'pageId', 'rpc', 'serverAdapter', 'src', 'state',
            'timeZone', 'uploadUrl', 'utl']);
});

test('each proxy is an instance of its handler and of Handler, pointing back to the page', () => {
    const app = page();
    for (const [name, handlerClass] of [['src', SourceHandler], ['rpc', RpcHandler], ['dom', DomHandler],
        ['utl', UtilitiesHandler], ['dvc', DeviceHandler], ['dev', DevHandler]]) {
        assert.ok(app[name] instanceof handlerClass, name);
        assert.ok(app[name] instanceof Handler, name);
        assert.equal(app[name].gramlot, app, name);
    }
});

test('every moved member is reachable at its new path', () => {
    const app = page();
    assert.ok(app.src.builder instanceof GramlotBuilder);
    assert.equal(app.src.source, app.src.builder.source);
    assert.ok(app.src.renderer instanceof GramlotRenderer);
    assert.equal(app.src.binding.gramlot, app);
    assert.equal(app.src.logicRegistry.gramlot, app);
    assert.equal(app.data, app.src.builder.data);
    for (const name of ['startSource', 'mountMainSource', 'prepareSource', 'remoteSource']) {
        assert.equal(typeof app.src[name], 'function', name);
    }
    assert.equal(app.rpc.transport, null);
    assert.ok(app.rpc.remoteRequests instanceof Map);
    for (const name of ['getDomNode', 'getBaseSourceNode', 'reference']) assert.equal(typeof app.dom[name], 'function', name);
    assert.ok(app.utl.inout instanceof InOut);
    assert.equal(app.utl.inout.gramlot, app);
});


test('navigate uses the owning document and rejects executable, relative or credential URLs', () => {
    const calls=[];
    const owner={src:{renderer:{destination:{ownerDocument:{defaultView:{location:{assign:url=>calls.push(url)}}}}}}};
    const handler=new DomHandler(owner);
    handler.navigate('https://example.test/gallery/');
    assert.deepEqual(calls,['https://example.test/gallery/']);
    for(const url of ['javascript:alert(1)','data:text/html,x','file:///tmp/x','/gallery/',
        'https://name:password@example.test/',null,{}]) assert.throws(()=>handler.navigate(url));
    assert.equal(calls.length,1);
});

test('gramlot.dev has the command that opens the inspector of the page', () => {
    const app = page();
    assert.equal(typeof app.dev.openInspector, 'function');
    // No inspector is open: dispose removes nothing.
    app.dev.dispose();
    app.dispose();
});

test('legacy Inspector shortcuts work inside a field, respect modifiers and release the page listener', () => {
    const app = page();
    const document = app.src.renderer.destination.ownerDocument;
    const field = document.body.appendChild(document.createElement('input'));
    let opened = 0;
    app.dev.openInspector = async () => { opened++; };
    const press = (key, options = {}) => {
        const event = new document.defaultView.KeyboardEvent('keydown', {
            key, ctrlKey:true, shiftKey:true, bubbles:true, cancelable:true, ...options
        });
        field.dispatchEvent(event);
        return event.defaultPrevented;
    };
    field.addEventListener('keydown', event => event.stopPropagation());
    assert.ok(press('D'));
    assert.ok(press('i'));
    assert.ok(press('D', {repeat:true}));
    for (const extra of [{metaKey:true},{altKey:true},{ctrlKey:false},{shiftKey:false},{isComposing:true}]) {
        assert.equal(press('D', extra),false);
    }
    assert.equal(press('S'),false);
    assert.equal(opened,2);
    app.dispose();
    assert.equal(press('D'),false);
    assert.equal(opened,2);
});
