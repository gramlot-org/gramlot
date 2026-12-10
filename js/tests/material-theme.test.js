import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {appearanceStyles} from '../src/index-page-styles.js';

const css = readFileSync(new URL('../../themes/gramlot-base/theme.css', import.meta.url), 'utf8');

test('Base exposes the Material system contract and keeps references out of CSS', () => {
    const roles = new Set(Array.from(css.matchAll(/^\s*(--md-sys-[\w-]+):/gm), match => match[1]));
    for (const [family, count] of Object.entries({
        color:46, typescale:90, shape:15, state:8, elevation:6, motion:26
    })) {
        assert.equal([...roles].filter(role => role.startsWith('--md-sys-' + family + '-')).length, count, family);
    }
    assert.doesNotMatch(css, /--md-ref-/);
    for (const status of ['success', 'warning']) {
        for (const part of [status, 'on-' + status, status + '-container', 'on-' + status + '-container']) {
            assert.ok(css.includes('--gramlot-sys-color-' + part + ':'), part);
            assert.ok(!roles.has('--md-sys-color-' + part), part);
        }
    }
});

test('every literal Material system variable read by the framework belongs to Base', () => {
    const roles = new Set(Array.from(css.matchAll(/^\s*(--md-sys-[\w-]+):/gm), match => match[1]));
    function check(source, file) {
        for (const [, name] of source.matchAll(/var\(\s*(--md-sys-[\w-]+)\s*[,)]/g)) {
            assert.ok(roles.has(name), file + ': unknown ' + name);
        }
    }
    check(css, 'gramlot-base');
    for (const folder of ['../src/', '../../tools/gramlot-tools-inspector/src/', '../../themes/appearances/']) {
        const base = new URL(folder, import.meta.url);
        for (const file of readdirSync(base, {recursive:true})) {
            if (/\.(css|js)$/.test(file)) check(readFileSync(new URL(file, base), 'utf8'), folder + file);
        }
    }
});

test('both local fonts travel with Base and desktop keeps its reading size', () => {
    assert.equal(css.match(/data:font\/woff2;base64,d09GMg/g)?.length, 2);
    assert.match(css, /--gramlot-sys-typescale-code-font: "Roboto Mono", monospace/);
    assert.match(css, /--md-sys-typescale-body-medium-size: 13px/);
    assert.match(css, /--md-sys-typescale-body-medium-line-height: 16px/);
    assert.match(css, /--md-sys-shape-corner-extra-small: 4px/);
});

test('each Settings appearance has a distinct treatment independent of color and spacing', () => {
    const styles = Object.values(appearanceStyles).map(css => css.replace(/\/\*[^]*?\*\//g, '').trim());
    assert.equal(new Set(styles).size, styles.length);
    for (const style of styles) {
        assert.doesNotMatch(style, /--(?:md-sys-color-[\w-]+|gramlot-field-height|gramlot-font-size):/);
    }
});
