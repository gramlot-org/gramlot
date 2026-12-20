import assert from 'node:assert/strict';

/** A selected tree row and resting buttons on a surface panel, with the active theme tokens only. */
export async function mountAffordance(page) {
    await page.evaluate(async () => {
        const {Gramlot, GramlotBuilder, Bag, bundledCollections} = await import('/gramlot.js');
        const collections = bundledCollections.filter(collection => ['layout', 'tree'].includes(collection.name));
        const app = new Gramlot({document, transport: false, collections});
        app.data.setItem('affordance.nodes', new Bag({folder: new Bag({alpha: 'A'}), other: 'B', third: 'C'}));
        app.data.setItem('affordance.selection', 'other');
        const source = new GramlotBuilder(null, {collections});
        const panel = source.root.div({id: 'affordance-panel', datapath: 'affordance',
            style: 'background:var(--gramlot-surface);color:var(--gramlot-ink);padding:16px;display:flex;gap:24px'});
        panel.tree({id: 'affordance-tree', storepath: '.nodes', hideValues: true, selectedPath: '^.selection'});
        panel.button('Save', {id: 'affordance-button'});
        panel.button('Later', {id: 'affordance-quiet', class: 'button--quiet'});
        app.src.startSource(source.toTytx());
    });
    await page.locator('#affordance-button button#control').waitFor();
    await page.waitForFunction(() =>
        document.getElementById('affordance-tree')?.shadowRoot?.querySelector('[aria-selected=true]>.row'));
}

function measure(page) {
    return page.evaluate(() => {
        const style = element => getComputedStyle(element);
        const row = document.getElementById('affordance-tree').shadowRoot.querySelector('[aria-selected=true]>.row');
        const control = id => document.getElementById(id).shadowRoot.querySelector('button#control');
        const button = style(control('affordance-button'));
        const quiet = style(control('affordance-quiet'));
        return {
            panel: style(document.getElementById('affordance-panel')).backgroundColor,
            rowBackground: style(row).backgroundColor, rowColor: style(row).color,
            buttonBackground: button.backgroundColor, buttonBorder: parseFloat(button.borderTopWidth),
            buttonBorderColor: button.borderTopColor,
            quietBackground: quiet.backgroundColor, quietBorder: parseFloat(quiet.borderTopWidth),
        };
    });
}

/** Tree selection follows the palette and mode (#214). A standard button keeps a resting affordance (#215). */
export async function exerciseAffordance(page, switchTheme, theme) {
    const rest = await measure(page);
    assert.notEqual(rest.rowBackground, rest.panel, 'selected tree row has the panel background');
    assert.ok(rest.buttonBackground !== rest.panel || (rest.buttonBorder > 0 && rest.buttonBorderColor !== rest.panel),
        'standard button looks like plain text on the surface');
    assert.equal(rest.quietBackground, 'rgba(0, 0, 0, 0)', 'quiet button has a resting fill');
    assert.equal(rest.quietBorder, 0, 'quiet button has a resting border');

    await switchTheme('palette');
    const palette = await measure(page);
    // Ant palettes may share the same neutral fill. Check the actual role, then
    // change that role on the mounted tree and verify both update and restoration.
    assert.notEqual(palette.buttonBackground, rest.buttonBackground, 'mounted button ignored the palette');
    const root = page.locator('html');
    const selectedFill = () => root.evaluate(element =>
        getComputedStyle(element).getPropertyValue('--gramlot-color-fill-secondary').trim());
    const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(pair => parseInt(pair, 16)).join(', ') + ')';
    assert.equal(palette.rowBackground, rgb(await selectedFill()));
    await root.evaluate(element => element.style.setProperty('--gramlot-color-fill-secondary', '#123456'));
    assert.equal((await measure(page)).rowBackground, 'rgb(18, 52, 86)');
    await root.evaluate(element => element.style.removeProperty('--gramlot-color-fill-secondary'));
    assert.equal((await measure(page)).rowBackground, palette.rowBackground);
    await switchTheme('reset');

    if (theme !== 'gramlot-index') {
        await switchTheme('mode');
        const mode = await measure(page);
        assert.notEqual(mode.rowBackground, rest.rowBackground, 'mounted tree ignored the color mode change');
        assert.notEqual(mode.rowColor, rest.rowColor, 'selected tree text ignored the color mode change');
        await switchTheme('reset');
    }

    // An explicit tree token wins over the theme tokens.
    const tree = page.locator('#affordance-tree');
    await tree.evaluate(element => element.style.setProperty('--gramlot-tree-selected-background', 'rgb(1, 2, 3)'));
    assert.equal((await measure(page)).rowBackground, 'rgb(1, 2, 3)');
    await tree.evaluate(element => element.style.removeProperty('--gramlot-tree-selected-background'));
}
