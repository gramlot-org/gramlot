import assert from 'node:assert/strict';
import {chromium,webkit} from '../js/node_modules/playwright/index.mjs';

function sample() {
    const samples = window.samples391 = [];
    function tick() {
        const root = document.documentElement;
        if (!root || !document.body) return requestAnimationFrame(tick);
        const loading = root.dataset.gramlotLoading;
        const style = getComputedStyle(root);
        const body = getComputedStyle(document.body);
        const current = [loading || 'done',style.backgroundColor,body.backgroundColor,style.colorScheme,Number(body.opacity)>0];
        if (String(current)!==String(samples.at(-1))) samples.push(current);
        if (loading) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}
const dark = color => Number(color.match(/\d+/)[0]) < 128;
async function check(frame, expected, label) {
    await frame.waitForFunction(()=>window.samples391?.at(-1)?.[0]==='done');
    const samples = await frame.evaluate(()=>window.samples391);
    console.log(label,frame.url(),JSON.stringify(samples));
    assert.equal(samples[0][0],'hidden');
    assert.ok(samples.some(([state])=>state==='revealing'));
    for (const [state,root,body,,visible] of samples) {
        if (state !== 'done') assert.equal(dark(root),expected==='dark',state+' background');
        if (visible && body!=='rgba(0, 0, 0, 0)') assert.equal(dark(body),expected==='dark',state+' body');
    }
}
async function run(browser, url, system, theme) {
    const expected = theme==='auto'?system:theme;
    const context = await browser.newContext({colorScheme:system,storageState:{cookies:[],origins:[{
        origin:new URL(url).origin,localStorage:[{name:'gramlot.index.theme:/',value:JSON.stringify({style:{name:'Standard'},theme})}]
    }]}});
    try {
        await context.addInitScript(sample);
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e=>errors.push(e.message));
        await page.goto(url);
        await check(page,expected,'cold');
        await page.reload();
        await check(page,expected,'reload');
        let direct;
        for (const key of ['e01','e03']) {
            const search = page.locator('#gallery-search input');
            await search.click();
            await search.fill(key);
            const option = page.locator('[role=option]:visible').filter({hasText:'· '+key+' ·'}).first();
            await option.waitFor();
            const next = page.waitForEvent('framenavigated', f=>f.url().includes('wrapper=data,gallery') || f.url().includes('wrapper=data%2Cgallery'));
            await option.click();
            const lesson = await next;
            await check(lesson,expected,key);
            await check(lesson.parentFrame(),expected,'index');
            direct = lesson.url();
        }
        // An independent lesson has no parent or saved index at that pathname.
        await page.goto(direct);
        await check(page,system,'standalone lesson');
        assert.deepEqual(errors,[]);
    } finally {await context.close();}
}
let failures = 0;
for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
        for (const url of process.argv.slice(2)) for (const system of ['dark','light']) {
            for (const theme of [system==='dark'?'light':'dark','auto']) {
                const label = [engine.name(),url,system,theme].join(' ');
                try {await run(browser,url,system,theme);console.log('PASS',label);}
                catch(error){console.error('FAIL',label,error); failures++;}
            }
        }
    } finally {await browser.close();}
}
assert.equal(failures,0);
