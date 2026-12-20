/** Exercise the shipped base stylesheet and every Settings combination in a real CSS engine. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {appearanceStyles, paletteStyles} from '../js/src/index-page-styles.js';
import {densityStyles} from '../js/src/density.js';

const [entry, ...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
const css = await readFile(new URL('../themes/gramlot-base/theme.css', import.meta.url), 'utf8');
for (const engine of engines) {
    const browser = await playwright[engine].launch();
    try {
        const page = await browser.newPage({reducedMotion:'reduce'});
        await page.setContent('<!doctype html><h2>Title</h2><span role="status">Ready</span>' +
            '<button>Save</button><button class="button--primary">Confirm</button><div></div>');
        await page.addStyleTag({content:css});
        for (const selector of ['[data-theme="dark"]', '.gramlot-toolbar-graphite']) {
            const colors = await page.evaluate(selector => {
                const strip = document.createElement('section');
                if (selector.startsWith('.')) strip.className = selector.slice(1);
                else strip.dataset.theme = 'dark';
                document.body.append(strip);
                const token = (node, name) => getComputedStyle(node).getPropertyValue(name).trim();
                const values = ['--gramlot-choice-background', '--gramlot-field-background',
                    '--gramlot-button-color', '--gramlot-color-primary-bg-ink'].map(name => token(strip, name));
                strip.remove();
                return [...values, token(document.body, '--gramlot-button-color')];
            }, selector);
            assert.equal(colors[0], colors[1], selector);
            assert.equal(colors[2], colors[3], selector);
            assert.notEqual(colors[2], colors[4], selector);
        }
        const result = await page.evaluate(({appearances, palettes, density}) => {
            const root = document.documentElement;
            const sheet = document.head.appendChild(document.createElement('style'));
            const heading = document.querySelector('h2');
            heading.style.setProperty('--gramlot-sys-typescale-title-medium-size', '23px');
            heading.style.setProperty('--gramlot-sys-typescale-title-medium-tracking', '2px');
            const probe = document.querySelector('div');
            const shadows = [];
            for (let level = 1; level <= 5; level++) {
                probe.style.boxShadow = 'var(--gramlot-sys-elevation-shadow-' + level + ')';
                const key = '--gramlot-sys-elevation-level' + level;
                const values = () => getComputedStyle(probe).boxShadow.match(/[\d.]+px/g)?.map(parseFloat);
                const normal = values();
                root.style.setProperty(key, '0px');
                const flat = values();
                root.style.removeProperty(key);
                shadows.push({normal, flat, restored:values()});
            }
            const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
            function luminance(...colors) {
                for (const color of colors) {
                    ctx.fillStyle = color;
                    ctx.fillRect(0, 0, 1, 1);
                }
                const channels = Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3), c => c / 255)
                    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
                return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
            }
            const failures = [];
            let combinations = 0;
            for (const [appearance, a] of Object.entries(appearances)) {
                for (const [palette, p] of Object.entries(palettes)) {
                    sheet.textContent = [a, p, density].join('\n');
                    for (const mode of ['light', 'dark']) {
                        root.dataset.theme = mode;
                        combinations++;
                        const surface = getComputedStyle(document.body).backgroundColor;
                        for (const el of document.querySelectorAll('button, [role=status]')) {
                            const style = getComputedStyle(el);
                            const bg = luminance(surface, style.backgroundColor);
                            const fg = luminance(surface, style.backgroundColor, style.color);
                            const ratio = (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
                            if (ratio < 4.5) failures.push({appearance, palette, mode, text:el.textContent, ratio});
                        }
                        if (getComputedStyle(document.querySelector('[role=status]')).color !== getComputedStyle(document.body).color)
                            failures.push({appearance, palette, mode, reason:'status must inherit text color'});
                    }
                }
            }
            return {shadows, combinations, failures, size:getComputedStyle(heading).fontSize,
                tracking:getComputedStyle(heading).letterSpacing};
        }, {appearances:appearanceStyles, palettes:paletteStyles, density:densityStyles[0]});
        assert.equal(result.size, '23px');
        assert.equal(result.tracking, '2px');
        assert.equal(result.combinations, 64);
        assert.deepEqual(result.failures, []);
        const offsets = [[1,2,1,3,1], [1,2,2,6,2], [1,3,4,8,3], [2,3,6,10,4], [4,4,8,12,6]];
        for (const [i, [y, blur, ambientY, ambientBlur, spread]] of offsets.entries()) {
            const expected = [0, y, blur, 0, 0, ambientY, ambientBlur, spread];
            const {normal, flat, restored} = result.shadows[i];
            assert.deepEqual(normal, expected);
            assert.deepEqual(flat, expected.map(() => 0));
            assert.deepEqual(restored, expected);
        }
        console.log(engine, 'PASS: 64 combinations, local typography and five elevation levels');
    } finally {
        await browser.close();
    }
}
