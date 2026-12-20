import test from 'node:test';
import assert from 'node:assert/strict';
import {paletteStyles, themeTokens} from '../src/index-page-styles.js';
import {generate} from '@ant-design/colors';
import {antColors,antPalettes,buttonPair} from '../src/ant-palette.js';
const colorsFor = (seed,dark)=>antColors(generate,{primary:seed},dark);

const prefix = '--gramlot-color-';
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

test('the generator accepts only sRGB hex seeds, boolean modes', () => {
    for (const seed of ['#fff', '456bc4', '#112233ff', '#zzzzzz', null, ['#456bc4']]) {
        assert.throws(() => colorsFor(seed, true), TypeError);
    }
    assert.throws(() => colorsFor('#456bc4', 'false'), TypeError);
});

test('Settings embeds the current Ant palette roles in both modes', () => {
    assert.deepEqual(Object.keys(paletteStyles), Object.keys(antPalettes));
    assert.equal(paletteStyles.default, '');
    for (const [name, {seed}] of Object.entries(antPalettes)) {
        const css = name === 'default' ? themeTokens : paletteStyles[name];
        const modes = [...css.matchAll(/\{([^{}]+)\}/g)].map(match => Object.fromEntries(
            [...match[1].matchAll(/(--gramlot-color-[\w-]+):\s*(#[\da-f]{6});/gi)]
                .map(item => [item[1], item[2]]))).filter(colors => colors[prefix + 'bg-container']);
        const light = colorsFor(seed, false);
        const dark = colorsFor(seed, true);
        assert.deepEqual(modes, [light, dark, dark], name);
    }
});

for (const dark of [false, true]) {
    const mode = dark ? 'dark' : 'light';
    test(mode+' independent accents preserve primary and status colors',()=>{
        const base=colorsFor('#00663a',dark);
        const changed=antColors(generate,{primary:'#00663a',secondary:'#c39a3c'},dark);
        for (const key of Object.keys(base)) {
            if (!key.startsWith('--gramlot-color-secondary')) assert.equal(base[key],changed[key]);
        }
        assert.equal(changed[prefix+'secondary'],dark?'#a98636':'#c39a3c');
        assert.equal(changed[prefix+'primary'],dark?'#035a34':'#00663a');
    });

    test(`${mode} keeps text and matching icons legible on filled and selected surfaces`, () => {
        const standalone = ['#456bc4', '#6750a4', '#ffc400', '#ff8800'].map(seed => ({seed}));
        for (const {seed} of [...Object.values(antPalettes), ...standalone]) {
            const colors = colorsFor(seed, dark);
            function check(prefix, background, foreground, opacities=[0, .08, .10]) {
                for (const opacity of opacities) {
                    const ratio = contrast(colors[prefix + background], colors[prefix + foreground], opacity);
                    assert.ok(ratio >= 4.5, `${seed} ${background}/${foreground} at ${opacity} scored ${ratio}`);
                }
            }
            for (const role of ['primary', 'secondary', 'tertiary', 'error', 'success', 'warning']) {
                check(prefix, role, role+'-ink',[0]);
                const scale = Array.from({length:10},(_,i)=>colors[prefix+role+'-'+(i+1)]);
                const pair = buttonPair(scale,5,.10);
                for (const opacity of [0,.08,.10]) {
                    assert.ok(contrast(pair.color,pair.foreground,opacity)>=4.5,seed+' '+role);
                }
                if (role==='primary') {
                    assert.equal(colors[prefix+'primary'],scale[5]);
                    check(prefix,'primary-button','primary-button-ink');
                }
                check(prefix, role+'-bg',role+'-bg-ink');
            }
            check(prefix, 'bg-container', 'text');
            check(prefix, 'fill-secondary', 'text');
            check(prefix, 'bg-spotlight', 'text-light-solid');
        }
    });
}

test('custom surfaces preserve accents and readable text across the sRGB cube',()=>{
    for (const dark of [false,true]) {
        const original = colorsFor('#0090ff',dark);
        const values = ['00','40','75','76','77','80','bf','ff'];
        for (const r of values) for (const g of values) for (const b of values) {
            const bg = '#'+r+g+b;
            const colors = antColors(generate,{primary:'#0090ff'},dark,bg);
            assert.equal(colors[prefix+'bg-container'],bg);
            for (const key of ['primary','secondary','tertiary','primary-button']) {
                assert.equal(colors[prefix+key],original[prefix+key]);
            }
            for (const role of ['bg-base','bg-layout','bg-container','bg-elevated','fill','fill-secondary','fill-tertiary']) {
                for (const key of ['text','text-secondary','text-tertiary','link']) {
                    assert.ok(contrast(colors[prefix+role],colors[prefix+key],0)>=4.5,bg+' '+role+' '+key);
                }
            }
        }
    }
});
