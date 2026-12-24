#!/usr/bin/env bash
# Gramlot 0.7.0 focused regression qualification: Form, Wizard, Markdown, iframe tabs.
#
# Run from the core checkout root on a GitHub hosted runner, AFTER:
#   npm --prefix js ci --ignore-scripts, the runtime build, the Python package
#   installation and "js/node_modules/.bin/playwright install --with-deps chromium webkit".
# This script installs and builds nothing, and writes nothing to the checkout.
# It uses core fixtures only: no Gallery, adapter or database.
#
# Every step runs even when an earlier one fails. Any failure gives exit status 1.
# Checks named "RISK" reproduce defects found by static review; they fail until those are fixed.
set -uo pipefail

ROOT=$PWD
ENTRY=$ROOT/js/node_modules/playwright/index.mjs
PYTHON=${GRAMLOT_TEST_PYTHON:-$(command -v python || command -v python3)}
export GRAMLOT_TEST_PYTHON=$PYTHON

for file in "$ENTRY" js/dist/gramlot.js scripts/verify_index_ide_browser.mjs js/tests/wizard.test.js; do
    [ -f "$file" ] || { echo "Missing prerequisite: $file (run from the built core checkout)" >&2; exit 2; }
done
"$PYTHON" -c 'import gramlot' || { echo "The gramlot Python package is not installed" >&2; exit 2; }

failed=()
run() {
    local name=$1; shift
    echo "::group::$name"
    timeout 420 "$@"
    local status=$?
    echo "::endgroup::"
    if [ "$status" -eq 0 ]; then echo "PASS $name"
    else echo "FAIL $name (exit $status)"; failed+=("$name"); fi
}

# 2. Existing browser checks. One process per engine keeps the results separate.
for engine in chromium webkit; do
    run "Index, IDE and Markdown Split: $engine" node scripts/verify_index_ide_browser.mjs "$PYTHON" "$ENTRY" "$engine"
    run "Markdown editor: $engine" node scripts/verify_markdown_editor_browser.mjs "$ENTRY" "$engine"
    run "Preview history: $engine" node scripts/verify_preview_history_browser.mjs "$ENTRY" "$engine"
    run "Window tabs: $engine" node scripts/verify_window_tabs_browser.mjs "$ENTRY" "$engine"
    run "Tab bar touch: $engine" node scripts/verify_tab_bar_touch_browser.mjs "$ENTRY" "$engine"
done
run "Page modules: chromium" node scripts/verify_page_module_browser.mjs "$PYTHON" "$ENTRY" chromium
# New in 0.7, not called by tests.yml. The engines are fixed inside each file.
run "Markdown inline HTML paste: chromium" node js/tests/markdown-paste.browser.mjs
run "Appearance: chromium and webkit" node js/tests/appearance.browser.mjs

# 3. Real-browser gaps: Form, Wizard and iframe reload have JSDOM coverage only.
probe() (
    cd "$ROOT/js" || exit 2
    ENGINE=$1 node --input-type=module - <<'PROBE'
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import * as playwright from 'playwright';

const engine = process.env.ENGINE;
const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:process.cwd() + '/src', contents:`
import {Bag, Gramlot, GramlotBuilder} from './index.js';
import {sourceTarget} from '@genrojs/builders';
import inputs from './components/inputs.js';
import grid from './components/grid.js';
import layout from './components/layout.js';

const collections = [inputs, grid, layout];
const app = new Gramlot({document, transport:false, collections});
grid.registerCommands(app);
const builder = new GramlotBuilder(null, {collections});
const root = builder.root;
const calls = [];
const scenarios = {
    form() {
        app.data.setItem('pilot.frm.data', new Bag({name:'Anna'}));
        root.div({id:'box', datapath:'pilot'})
            .frameForm({frameCode:'test', datapath:'.frm', store:'memory'}).record.textbox({value:'^.name', id:'name'});
    },
    wizard() {
        class Logic { createApp(source, {data}) { calls.push(data.getItem('General.value')); return true; } }
        app.src.logicRegistry.register(Logic, {group:null, resource:'/wizard-probe.js'});
        const names = ['Template', 'General', 'Review'];
        app.data.setItem('record', new Bag(Object.fromEntries(
            names.map(name => [name, new Bag({value:name === 'General' ? '' : 'ok'})]))));
        const stack = root.div({id:'box'}).stackContainer({id:'wizard', variant:'wizard', form:true, datapath:'record',
            selectedPage:'^currentStep', onFinish:'createApp', finishLabel:'Create'});
        for (const name of names) stack.contentPane({pageName:name, title:name, datapath:'.' + name})
            .textbox({id:name, value:'^.value', ...name === 'General' ? {validate_notnull:true} : {}});
    },
    tabs() {
        app.data.setItem('page', 'notes');
        const tabs = root.div({id:'box'}).tabContainer({id:'pages', selectedPage:'^page'});
        tabs.contentPane({title:'Notes', pageName:'notes'}).p('Keep me');
        tabs.contentPane({title:'Plain', pageName:'plain', reloadable:true}).iframe({src:'/plain', lazy:false});
        tabs.contentPane({title:'Hash', pageName:'hash', reloadable:true}).iframe({src:'/hash#part', lazy:false});
    },
    rows() {
        const rows = new Bag();
        for (const i of [0, 1, 2]) rows.setItem('r_' + i, new Bag({name:'Person ' + i}));
        app.data.setItem('pilot.view.rows', rows);
        const pane = root.div({id:'box', datapath:'pilot'});
        const frame = pane.frameGrid({datapath:'.view', storepath:'.rows', rowMode:'values'});
        frame.grid.struct().column({field:'name'});
        frame.grid.linkedForm({frameCode:'test', datapath:'.frm', store:'memory', identifier:'nodelabel',
            formRoot:pane.div(), loadEvent:'onSelected'}).record.textbox({value:'^.name', id:'name'});
    },
};
scenarios[location.pathname.slice(1)]();
app.src.startSource(builder.toTytx());
window.probe = {app, calls, get:path => app.data.getItem(path),
    store:() => sourceTarget(app.src.builder.nodeById('test_form'))._internal.formStore};
`}});

const browser = await playwright[engine].launch();
let failures = 0;

async function check(name, scenario, body) {
    const context = await browser.newContext({viewport:{width:1000, height:800}});
    const errors = [], hits = {};
    try {
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        page.on('pageerror', error => errors.push(error.message));
        await context.route('https://probe.test/**', route => {
            const path = new URL(route.request().url()).pathname;
            hits[path] = (hits[path] ?? 0) + 1;
            if (path === '/app.js') return route.fulfill({contentType:'text/javascript', body:bundle.outputFiles[0].text});
            if (path === '/plain' || path === '/hash') return route.fulfill({contentType:'text/html',
                headers:{'cache-control':'no-store'}, body:'<!doctype html><p id="part">Frame</p>'});
            if (path !== '/' + scenario) return route.fulfill({status:404, body:''});
            return route.fulfill({contentType:'text/html', body:'<!doctype html><style>#box{height:400px}#wizard,#pages{height:100%}</style>' +
                '<main id="gramlot-root"></main><script type="module" src="/app.js"></script>'});
        });
        await page.goto('https://probe.test/' + scenario);
        await page.waitForFunction(() => window.probe !== undefined);
        await body(page, hits);
        assert.deepEqual(errors, [], 'no uncaught page errors');
        console.log(`${engine}: PASS ${name}`);
    } catch (error) {
        failures++;
        console.error(`${engine}: FAIL ${name}\n${error.stack}\nPage errors: ${JSON.stringify(errors)}`);
    } finally { await context.close(); }
}

const dataIs = (page, path, value) =>
    page.waitForFunction(([path, value]) => window.probe.get(path) === value, [path, value]);
const hitsReach = async (hits, path, count) => {
    for (const end = Date.now() + 4000; Date.now() < end; await new Promise(done => setTimeout(done, 50))) {
        if ((hits[path] ?? 0) >= count) return;
    }
    assert.fail(`${path}: expected ${count} requests, received ${hits[path] ?? 0}`);
};

await check('Form lock, save and pending-changes dialog', 'form', async page => {
    const input = page.locator('#name input').first();
    const type = async value => {
        await input.fill(value);
        await input.press('Tab');
        await dataIs(page, 'pilot.frm.record.name', value);
        await page.waitForFunction(() => window.probe.store().session.hasUnsavedChanges);
    };
    await dataIs(page, 'pilot.frm.record.name', 'Anna');
    await type('Ada');
    await page.evaluate(() => { window.probe.store().setLocked(true); });
    await page.waitForFunction(() => document.getElementById('name').closest('[inert]'));
    assert.equal(await page.evaluate(() => window.probe.store().save()), false);
    await page.evaluate(() => { window.probe.store().setLocked(false); });
    await page.waitForFunction(() => !document.getElementById('name').closest('[inert]'));
    assert.equal(await page.evaluate(() => window.probe.store().save()), true);
    await dataIs(page, 'pilot.frm.data.name', 'Ada');

    await type('Eve');
    const leave = async label => {
        await page.evaluate(() => { window.attempt = window.probe.store().requestLoad('*dismiss*'); });
        await page.locator('dialog.gramlot-ask button').getByText(label, {exact:true}).click();
        return page.evaluate(() => window.attempt);
    };
    assert.equal(await leave('Cancel'), false);
    await dataIs(page, 'pilot.frm.record.name', 'Eve');
    await dataIs(page, 'pilot.frm.data.name', 'Ada');
    assert.equal(await leave('Save'), true);
    await dataIs(page, 'pilot.frm.data.name', 'Eve');
});

await check('Wizard validation, focus, Back and Finish', 'wizard', async page => {
    const buttons = page.locator('#wizard .actions button');
    const back = buttons.nth(1), next = buttons.nth(2);
    await dataIs(page, 'currentStep', 'Template');
    await next.click();
    await dataIs(page, 'currentStep', 'General');
    await next.click();
    await page.waitForFunction(() => {
        const field = document.getElementById('General').control;
        return field.getRootNode().activeElement === field;
    });
    await dataIs(page, 'currentStep', 'General');
    const input = page.locator('#General input').first();
    await input.fill('demo');
    await input.press('Tab');
    await dataIs(page, 'record.General.value', 'demo');
    await next.click();
    await dataIs(page, 'currentStep', 'Review');
    await back.click();
    await dataIs(page, 'currentStep', 'General');
    assert.equal(await input.inputValue(), 'demo');
    await next.click();
    await dataIs(page, 'currentStep', 'Review');
    assert.equal(await next.textContent(), 'Create');
    await next.click();
    await page.waitForFunction(() => window.probe.calls.length > 0);
    await page.waitForFunction(() => document.getElementById('wizard').shadowRoot
        .querySelector('.actions').getAttribute('aria-busy') === 'false');
    assert.deepEqual(await page.evaluate(() => window.probe.calls), ['demo']);
    assert.equal(await next.isDisabled(), true);
});

const reload = async (page, hits, title, path) => {
    await hitsReach(hits, path, 1);
    const before = hits[path];
    await page.locator(`[aria-label="Reload ${title}"]`).click();
    await hitsReach(hits, path, before + 1);
    assert.equal(await page.evaluate(() => window.probe.get('page')), 'notes', 'reload keeps the selected tab');
};
await check('iframe tab reload requests the page again', 'tabs', (page, hits) => reload(page, hits, 'Plain', '/plain'));
await check('RISK iframe tab reload with a URL fragment', 'tabs', (page, hits) => reload(page, hits, 'Hash', '/hash'));

await check('RISK memory Form insert after deleting an earlier row', 'rows', async page => {
    await page.waitForFunction(() => window.probe.store()?.grid._internal.gridCollectionView);
    const steps = await page.evaluate(async () => {
        const store = window.probe.store();
        const loaded = await store.goToRecord('r_0');
        const deleted = await store.deleteItem();
        const created = await store.newrecord();
        window.probe.app.data.setItem('pilot.frm.record.name', 'New person');
        const saved = await store.save();
        return {loaded, deleted, created, saved, error:window.probe.get('pilot.frm.controller.error') ?? null};
    });
    assert.deepEqual(steps, {loaded:true, deleted:true, created:true, saved:true, error:null});
});

await browser.close();
process.exitCode = failures ? 1 : 0;
PROBE
)
export -f probe
export ROOT
for engine in chromium webkit; do
    run "Form, Wizard and iframe tabs: $engine" bash -c 'probe "$1"' probe "$engine"
done

if [ "${#failed[@]}" -gt 0 ]; then
    printf 'Failed step: %s\n' "${failed[@]}" >&2
    exit 1
fi
echo "All focused 0.7.0 checks passed"
