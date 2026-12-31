import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chartPalette} from '../src/components/chart-domains.js';

const luminance = hex => hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) /
    (Math.min(luminance(a), luminance(b)) + .05);

test('Base maps static widget fills to palette roles and applies hover to the chosen button pair', () => {
    const css = readFileSync(new URL('../../themes/gramlot-base/theme.css', import.meta.url), 'utf8');
    for (const [hook,role] of Object.entries({
        'gramlot-button-background':'primary-bg',
        'gramlot-button-color':'primary-bg-ink',
        'gramlot-header-background':'bg-container',
        'gramlot-grid-group-background':'bg-elevated',
        'gramlot-grid-row-alt-background':'bg-layout',
        'gramlot-comp-list-list-item-selected-container-color':'fill-secondary'
    })) {
        assert.ok(css.includes('--'+hook+': var(--gramlot-color-'+role+');'),hook);
    }
    assert.ok(css.includes('--gramlot-comp-data-table-row-item-selected-container-color: color-mix(in srgb, var(--gramlot-color-link) 40%, var(--gramlot-grid-background));'));
    for (const token of ['header-background', 'header-border-color', 'column-border-color']) {
        assert.ok(css.includes('--gramlot-grid-' + token + ': color-mix(in srgb, var(--gramlot-'), token);
    }
    assert.match(css, /--gramlot-button-hover: color-mix\([^;]+var\(--gramlot-sys-state-hover-state-layer-opacity\)[^;]+var\(--gramlot-button-background\)/);
});

for (const file of ['gramlot-base/theme.css',
    ...['indigo','purple','green','teal','orange','red','neutral'].map(name => `palettes/${name}.css`)]) {
    test(`${file}: surface/header pairs remain legible in light, system dark and explicit dark`, () => {
        const css = readFileSync(new URL(`../../themes/${file}`, import.meta.url), 'utf8');
        const modes = [...css.matchAll(/\{([^{}]+)\}/g)].map(match => Object.fromEntries(
            [...match[1].matchAll(/--gramlot-color-([\w-]+):\s*(#[\da-f]{6});/gi)].map(item => [item[1], item[2]])))
            .filter(tokens => tokens['bg-container']);
        assert.equal(modes.length, 3);
        for (const tokens of modes) {
            for (const color of chartPalette) {
                assert.ok(contrast(color, tokens['bg-base']) >= 3, file + ' plot ' + color);
                assert.ok(contrast(color, '#ffffff') >= 4.5, 'inside label ' + color);
            }
            for (const [background, foreground] of [
                ['bg-base','text'], ['bg-layout','text'],
                ['bg-container','text'], ['bg-elevated','text'],
                ['fill-secondary','text'], ['primary','primary-ink'],
                ['primary-bg','primary-bg-ink'], ['secondary-bg','secondary-bg-ink'],
                ['error-bg','error-bg-ink']
            ]) {
                assert.ok(tokens[background] && tokens[foreground]);
                assert.ok(contrast(tokens[background], tokens[foreground]) >= 4.5, `${background}/${foreground}`);
            }
            assert.notEqual(tokens['bg-layout'], tokens['bg-elevated']);
            assert.notEqual(tokens['fill-secondary'], tokens['bg-base']);
            assert.notEqual(tokens['fill-secondary'], tokens['bg-layout']);
        }
        for (const role of Object.keys(modes[1])) {
            assert.equal(modes[1][role], modes[2][role], `system and explicit dark share ${role}`);
        }
        assert.ok(luminance(modes[2]['bg-elevated']) < .15, 'dark headers remain dark');
    });
}
