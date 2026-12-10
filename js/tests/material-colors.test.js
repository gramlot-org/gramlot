import test from 'node:test';
import assert from 'node:assert/strict';
import {paletteStyles, themeTokens} from '../src/index-page-styles.js';
import {materialColors, materialPalettes} from '../scripts/material-colors.mjs';

const md = '--md-sys-color-';
const gramlot = '--gramlot-sys-color-';
const rgb = hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));

function luminance(channels) {
    return channels.map(channel => channel / 255)
        .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
        .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
}

function contrast(background, foreground, opacity) {
    const ink = rgb(foreground);
    const composite = rgb(background).map((c, i) => Math.round(c * (1 - opacity) + ink[i] * opacity));
    const a = luminance(composite);
    const b = luminance(ink);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

test('the generator accepts only sRGB hex seeds, boolean modes and named variants', () => {
    for (const seed of ['#fff', '456bc4', '#112233ff', '#zzzzzz', null, ['#456bc4']]) {
        assert.throws(() => materialColors(seed, true, 'vibrant'), TypeError);
    }
    assert.throws(() => materialColors('#456bc4', 'false', 'vibrant'), TypeError);
    for (const variant of ['unknown', ['vibrant'], 'toString', null]) {
        assert.throws(() => materialColors('#456bc4', false, variant), TypeError);
    }
});

test('Settings embeds the current Material palette roles in both modes', () => {
    assert.deepEqual(Object.keys(paletteStyles), Object.keys(materialPalettes));
    assert.equal(paletteStyles.default, '');
    for (const [name, {seed, variant}] of Object.entries(materialPalettes)) {
        const css = name === 'default' ? themeTokens : paletteStyles[name];
        const modes = [...css.matchAll(/\{([^{}]+)\}/g)].map(match => Object.fromEntries(
            [...match[1].matchAll(/(--(?:md|gramlot)-sys-color-[\w-]+):\s*(#[\da-f]{6});/gi)]
                .map(item => [item[1], item[2]]))).filter(colors => colors[md + 'surface']);
        const light = materialColors(seed, false, variant);
        const dark = materialColors(seed, true, variant);
        assert.deepEqual(modes, [light, dark, dark], name);
    }
});

for (const dark of [false, true]) {
    const mode = dark ? 'dark' : 'light';
    test(`${mode} exports the agreed system colors and stable semantic extensions`, () => {
        const colors = materialColors('#456bc4', dark, 'tonalSpot');
        const other = materialColors('#ff8800', dark, 'vibrant');
        assert.equal(Object.keys(colors).length, 54);
        assert.equal(Object.keys(colors).filter(key => key.startsWith(md)).length, 46);
        for (const value of Object.values(colors)) assert.match(value, /^#[0-9a-f]{6}$/);
        for (const role of ['background', 'on-background', 'surface-tint', 'surface-tint-color']) {
            assert.ok(!(md + role in colors));
        }
        assert.equal(colors[md + 'primary'], dark ? '#b2c5ff' : '#485d92');
        assert.notEqual(colors[md + 'primary'], other[md + 'primary']);
        for (const key of Object.keys(colors).filter(key => key.startsWith(gramlot))) {
            assert.equal(colors[key], other[key]);
        }
        assert.notEqual(colors[gramlot + 'success'], colors[gramlot + 'warning']);
    });

    test(`${mode} settings palettes have distinct accents and stable status colors`, () => {
        const choices = Object.values(materialPalettes).map(({seed, variant}) => materialColors(seed, dark, variant));
        assert.equal(new Set(choices.map(colors => colors[md + 'primary'])).size, 8);
        for (const role of Object.keys(choices[0]).filter(key => key.startsWith(gramlot))) {
            assert.equal(new Set(choices.map(colors => colors[role])).size, 1, role);
        }
        const {seed, variant} = materialPalettes.neutral;
        const neutral = materialColors(seed, dark, variant);
        for (const role of ['primary','secondary','tertiary','surface','surface-container-high']) {
            assert.equal(new Set(rgb(neutral[md + role])).size, 1, role);
        }
    });

    test(`${mode} keeps text and matching icons legible on filled and selected surfaces`, () => {
        const standalone = ['#456bc4', '#6750a4', '#ffc400', '#ff8800'].map(seed => ({seed, variant:'tonalSpot'}));
        for (const {seed, variant} of [...Object.values(materialPalettes), ...standalone]) {
            const colors = materialColors(seed, dark, variant);
            function check(prefix, background, foreground) {
                for (const opacity of [0, .08, .10]) {
                    const ratio = contrast(colors[prefix + background], colors[prefix + foreground], opacity);
                    assert.ok(ratio >= 4.5, `${seed} ${background}/${foreground} at ${opacity} scored ${ratio}`);
                }
            }
            for (const role of ['primary', 'secondary', 'tertiary', 'error', 'success', 'warning']) {
                const prefix = ['success', 'warning'].includes(role) ? gramlot : md;
                check(prefix, role, 'on-' + role);
                check(prefix, role + '-container', 'on-' + role + '-container');
            }
            check(md, 'surface', 'on-surface');
            check(md, 'surface-container-highest', 'on-surface');
            check(md, 'inverse-surface', 'inverse-on-surface');
        }
    });
}
