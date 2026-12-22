import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import inputs from '../src/components/inputs.js';
import layoutComponents from '../src/components/layout.js';
import {layoutWindow} from './helpers/layout-window.js';
import {formatValue} from '../src/format.js';
import {FormattedContent, MetaformatRegistry, booleanSegments, parseDict, segmentParts} from '../src/boolean-format.js';
import {displayText, renderFormatted} from '../src/formatted-content.js';
import {Page, GramlotServer} from '../src/server/index.js';
import {decodeAnswer} from './helpers/rpc-answer.js';

const B = (value, pattern, metaformats = new MetaformatRegistry()) =>
    formatValue(value, {dtype:'B', pattern}, {locale:'it', metaformats});

test('segments: 1 to 3, brackets around a ; and literal [[x]], ; inside a dict', () => {
    assert.deepEqual(booleanSegments('Sì'), ['Sì']);
    assert.deepEqual(booleanSegments('Sì;No'), ['Sì', 'No']);
    assert.deepEqual(booleanSegments('Sì;No;'), ['Sì', 'No', '']);
    assert.deepEqual(booleanSegments('[a;b];[[x]]'), ['a;b', '[x]']);
    assert.deepEqual(booleanSegments("{title:'a;b'}ok;no"), ["{title:'a;b'}ok", 'no']);
    assert.throws(() => booleanSegments('a;b;c;d'), /1 to 3 segments/);
});

test('dict parsing: object literal form; anything else is null', () => {
    assert.deepEqual(parseDict("{icon:'check', icon_color:\"green\", 'size':2, tag:false}"),
        {icon:'check', icon_color:'green', size:2, tag:false});
    assert.deepEqual(parseDict('{}'), {});
    for (const text of ['{netto}', '{a:}', '{a:1,}', '{a:1 b:2}', "{a:'x'", '{a:1, a:2}']) assert.equal(parseDict(text), null, text);
});

test('segment parts: dict anywhere, malformed dict stays text, tags span/div/img/false', () => {
    assert.deepEqual(segmentParts("Attivo {icon:'circle'} bello"), [
        {kind:'text', text:'Attivo '}, {kind:'element', tag:'span', attrs:{icon:'circle'}}, {kind:'text', text:' bello'}]);
    assert.deepEqual(segmentParts('Totale {netto}'), [{kind:'text', text:'Totale {netto}'}]);
    assert.equal(segmentParts("{tag:'img', src:'ok.svg'}")[0].tag, 'img');
    assert.equal(segmentParts("{tag:false, background_color:'green'}")[0].tag, false);
    assert.throws(() => segmentParts("{tag:'script'}"), /span, div, img or false/);
});

test('formatValue B: text segments are strings, null segment, no format gives true/false', () => {
    assert.equal(B(true, 'Sì;No'), 'Sì');
    assert.equal(B(false, 'Sì;No'), 'No');
    assert.equal(B(null, 'Sì;No'), '');
    assert.equal(B(null, 'Sì;No;?'), '?');
    assert.equal(B(false, 'Sì'), '');
    assert.equal(formatValue(true, {dtype:'B'}, {locale:'it'}), 'true');
    assert.equal(formatValue(true, 'Sì;No', {locale:'it'}), 'Sì');
    assert.throws(() => formatValue(true, {dtype:'B', pattern:'a', mask:'{}'}, {locale:'it'}), /no mask/);
    assert.throws(() => formatValue('x', {dtype:'B', pattern:'a'}, {locale:'it'}), /boolean or null/);
});

test('metaformats: standard, page names, unknown names and duplicates', () => {
    const registry = new MetaformatRegistry();
    registry.add('onoff', "{icon:'confirm'};{icon:'cancel'}");
    assert.ok(B(true, '#tick', registry) instanceof FormattedContent);
    assert.equal(B(false, '#tick', registry), '');
    assert.equal(B(false, '#onoff', registry).parts[0].attrs.icon, 'cancel');
    assert.equal(B(null, '#semaphore', registry).parts[0].attrs.icon_color, 'grey');
    assert.throws(() => B(true, '#lamp', registry), /Unknown metaformat: #lamp/);
    assert.throws(() => B(true, '#lamp;No', registry), /Unknown metaformat/);
    assert.throws(() => registry.add('tick', 'x'), /Duplicate metaformat/);
    assert.throws(() => registry.add('onoff', 'x'), /Duplicate metaformat/);
    registry.receive({onoff:"{icon:'confirm'};{icon:'cancel'}"});
    assert.throws(() => registry.receive({onoff:'x'}), /Duplicate metaformat/);
});

test('rendering: elements with style shortcuts and --name, icons, markup, accessible name, tag:false', () => {
    const {window} = new JSDOM('<div id="host"></div>');
    const host = window.document.getElementById('host');
    renderFormatted(B(true, "{background_color:'--gramlot-success', title:'ok'}Attivo"), host);
    const span = host.querySelector('span');
    assert.equal(span.getAttribute('style'), 'background-color: var(--gramlot-success)');
    assert.equal(span.getAttribute('title'), 'ok');
    assert.equal(host.textContent, 'Attivo');
    renderFormatted(B(true, "{icon:'confirm', icon_color:'--gramlot-success'}"), host);
    const named = host.querySelector('[role=img]');
    assert.equal(named.getAttribute('aria-label'), 'true');
    assert.ok(named.querySelector('[iconslot] img'));
    assert.equal(named.querySelector('[iconslot]').style.getPropertyValue('--gramlot-icon-color'), 'var(--gramlot-success)');
    renderFormatted(B(false, "x;<b>No</b> {tag:'div'}"), host);
    assert.equal(host.querySelector('b').textContent, 'No');
    assert.ok(host.querySelector('div'));
    renderFormatted(B(true, '<b>open'), host);
    assert.equal(host.textContent, '<b>open');
    assert.equal(host.querySelector('b'), null);
    renderFormatted(B(true, "{tag:false, background_color:'green'}"), host);
    assert.equal(host.getAttribute('style'), 'background-color: green');
    renderFormatted(B(false, "{tag:false, background_color:'green'};<i>no</i>"), host);
    assert.equal(host.getAttribute('style'), null);
    assert.throws(() => renderFormatted(B(true, "{onclick:'x'}"), host), /native event handler/);
    assert.throws(() => renderFormatted(B(true, "{tag:'img', src:'javascript:alert(1)'}"), host), /javascript: URL/);
    window.close();
});

test('text-only consumers read the segment text, else the accessible name', () => {
    const {window} = new JSDOM('');
    assert.equal(displayText(B(true, "{icon:'confirm'}Attivo"), window.document), 'Attivo');
    assert.equal(displayText(B(true, '<b>Sì</b>'), window.document), 'Sì');
    assert.equal(displayText(B(false, "a;{icon:'cancel'}"), window.document), 'false');
    assert.equal(displayText(B(null, "a;b;{icon:'circle'}"), window.document), 'not assigned');
    assert.equal(displayText('x', window.document), 'x');
    window.close();
});

test('a bound element and a grid column show a formatted boolean; _F gives its text', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    const collections = [inputs, layoutComponents, grid];
    const app = new Gramlot({document:window.document, transport:false, collections, locale:'en-US'});
    t.after(() => { app.dispose(); window.close(); });
    app._metaformats.add('onoff', "{icon:'confirm'}On;Off");
    app.data.setItem('flag', true);
    const rows = new Bag();
    rows.setItem('r1', null, {active:true});
    rows.setItem('r2', null, {active:false});
    app.data.setItem('rows', rows);
    const b = new GramlotBuilder(null, {collections});
    b.root.div('^flag', {id:'flag', format:'#onoff'});
    b.root.p("==_F(flag, {dtype:'B', pattern:'Sì;No'})", {id:'text', flag:'^flag'});
    b.root.grid({id:'grid', storepath:'rows', rowMode:'attributes'}).struct()
        .column({field:'active', name:'Active', dtype:'B', format:'#tick'});
    app.src.startSource(b.toTytx());
    t.mock.timers.tick(0);
    const flag = window.document.getElementById('flag');
    assert.equal(flag.textContent, 'On');
    assert.ok(flag.querySelector('[iconslot]'));
    assert.equal(window.document.getElementById('text').textContent, 'Sì');
    app.data.setItem('flag', false);
    assert.equal(flag.textContent, 'Off');
    assert.equal(flag.querySelector('[iconslot]'), null);
    assert.equal(window.document.getElementById('text').textContent, 'No');
    const cells = [...window.document.getElementById('grid').shadowRoot.querySelectorAll('tbody td')];
    assert.equal(cells[0].querySelector('[role=img]').getAttribute('aria-label'), 'true');
    assert.ok(cells[0].querySelector('[iconslot] img'));
    assert.equal(cells[1].textContent, '');
});

test('Page addMetaformat accompanies Source responses', async () => {
    class FormatPage extends Page {
        main(root) { this.addMetaformat('onoff', "{icon:'confirm'};{icon:'cancel'}"); root.div('x'); }
    }
    class Server extends GramlotServer {
        resolvePage() { return FormatPage; }
        resolveResources() { return {css:[], js:[]}; }
    }
    const server = new Server();
    const {pageId} = await server.openPage('/');
    const response = decodeAnswer(await server.call(toTytx({id:'main', pageId, contentType:'source', name:'main', params:{}})));
    assert.equal(response.error, undefined);
    assert.deepEqual(response.metaformats, {onoff:"{icon:'confirm'};{icon:'cancel'}"});
    assert.throws(() => new FormatPage().addMetaformat('tick', 'x'), /Duplicate metaformat/);
});
