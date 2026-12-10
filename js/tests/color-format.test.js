import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import inputs from '../src/components/inputs.js';
import layoutComponents from '../src/components/layout.js';
import {layoutWindow} from './helpers/layout-window.js';
import {formatValue} from '../src/format.js';
import {colorName} from '../src/color-format.js';
import namedColors from '../src/css-named-colors.json' with {type:'json'};
import {displayText, renderFormatted} from '../src/formatted-content.js';

const C = (value, pattern) => formatValue(value, {pattern}, {locale:'en'});

test('standard names: 148 CSS names, hex forms, the most recent name first', () => {
    assert.equal(Object.keys(namedColors).length, 148);
    assert.equal(colorName('#FF0000'), 'red');
    assert.equal(colorName('#f00'), 'red');
    assert.equal(colorName('#ff0000ff'), 'red');
    assert.equal(colorName('#ff000080'), null);
    assert.equal(colorName('#00000000'), 'transparent');
    assert.equal(colorName('#00ffff'), 'cyan');
    assert.equal(colorName('#ff00ff'), 'magenta');
    assert.equal(colorName('#808080'), 'grey');
    assert.equal(colorName('#2f4f4f'), 'darkslategrey');
    assert.equal(colorName('#456bc4'), null);
    assert.equal(colorName('red'), null);
});

test('color, color-text and color-text-name: swatch, text, name; not a colour is text only', () => {
    const {window} = new JSDOM('<div id="host"></div>');
    const host = window.document.getElementById('host');
    renderFormatted(C('#ff0000', 'color'), host);
    const swatch = host.querySelector('span[role=img]');
    assert.equal(swatch.getAttribute('aria-label'), '#ff0000');
    assert.equal(host.textContent, '');
    renderFormatted(C('#456bc4', 'color-text'), host);
    assert.equal(host.textContent, '#456bc4');
    assert.equal(host.querySelector('span').getAttribute('aria-hidden'), 'true');
    renderFormatted(C('#ff0000', 'color-text-name'), host);
    assert.equal(host.textContent, '#ff0000 red');
    renderFormatted(C('"Roboto", sans-serif', 'color-text'), host);
    assert.equal(host.textContent, '"Roboto", sans-serif');
    assert.equal(host.querySelector('span'), null);
    assert.equal(displayText(C('#ff0000', 'color-text-name'), window.document), '#ff0000 red');
    assert.equal(displayText(C('red', 'color'), window.document), 'red');
    assert.equal(C('', 'color'), '');
    assert.equal(formatValue(null, {dtype:'T', pattern:'color'}, {locale:'en'}), '');
    assert.throws(() => formatValue('x', {dtype:'T', pattern:'bold'}, {locale:'en'}), /Unsupported text format: bold/);
    window.close();
});

test('a bound element and a grid column show the same swatch', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    const collections = [inputs, layoutComponents, grid];
    const app = new Gramlot({document:window.document, transport:false, collections, locale:'en-US'});
    t.after(() => { app.dispose(); window.close(); });
    app.data.setItem('color', '#336699');
    const rows = new Bag();
    rows.setItem('r1', null, {value:'#456bc4'});
    rows.setItem('r2', null, {value:'"Roboto", sans-serif'});
    app.data.setItem('rows', rows);
    const b = new GramlotBuilder(null, {collections});
    b.root.div('^color', {id:'swatch', format:'color'});
    b.root.grid({id:'grid', storepath:'rows', rowMode:'attributes'}).struct()
        .column({field:'value', name:'Value', format:'color-text'});
    app.src.startSource(b.toTytx());
    t.mock.timers.tick(0);
    const swatch = window.document.querySelector('#swatch span[role=img]');
    assert.equal(swatch.getAttribute('aria-label'), '#336699');
    app.data.setItem('color', 'teal');
    assert.equal(window.document.querySelector('#swatch span[role=img]').getAttribute('aria-label'), 'teal');
    const cells = [...window.document.getElementById('grid').shadowRoot.querySelectorAll('tbody td')];
    assert.equal(cells[0].textContent, '#456bc4');
    assert.ok(cells[0].querySelector('span[aria-hidden=true]'));
    assert.equal(cells[1].textContent, '"Roboto", sans-serif');
    assert.equal(cells[1].querySelector('span[aria-hidden=true]'), null);
});
