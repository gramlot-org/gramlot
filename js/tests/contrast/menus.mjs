import assert from 'node:assert/strict';

export async function mountMenus(page, theme) {
    await page.evaluate(async theme => {
        const {Gramlot, GramlotBuilder, bundledCollections} = await import('/gramlot.js');
        const collections = bundledCollections.filter(collection => collection.name === 'layout');
        const app = new Gramlot({document, transport: false, collections});
        const commands = app.commands.registerGroup('document');
        for (const [name, label, icon] of [
            ['save', 'Save', 'save'], ['edit', 'Edit', 'edit'], ['copy', 'Copy', 'copy'],
            ['open', 'Open', 'folder']
        ]) commands.register(name, {label, icon, publish: name});

        const source = new GramlotBuilder(null, {collections});
        const frame = source.root.framePane({height: '480px', datapath: 'document'});
        const bar = frame.top.menu({presentation: 'bar', id: 'bar'});
        const center = frame.center.contentPane({frameTarget: true, padding: '16px'});
        const rail = frame.left.menu({presentation: 'bar', id: 'rail', orientation: 'vertical', labelPosition: 'tooltip'});
        function entries(menu, prefix) {
            menu.menuline('document:save', {id: prefix + '-save'});
            menu.menuline('document:edit', {id: prefix + '-checked', checked: true, icon_color: 'currentColor'});
            menu.menuline('document:copy', {id: prefix + '-disabled', disabled: true});
            return menu.menuline({id: prefix + '-more', caption: 'More', icon: 'folder'})
                .menu({id: prefix + '-submenu'});
        }
        entries(rail, 'rail').menuline('document:open', {id: 'rail-nested'});
        const popup = entries(bar, 'bar');
        const drop = center.dropDownButton('Actions', {id: 'drop'}).menu({id: 'drop-menu'});
        const area = center.div({id: 'area', tabindex: 0, padding: '24px'});
        area.p('Right-click for document commands');
        const context = area.menu({id: 'context-menu'});
        for (const [menu, prefix] of [[popup, 'bar-popup'], [drop, 'drop'], [context, 'context']]) {
            entries(menu, prefix).menuline('document:open', {id: prefix + '-nested'});
        }
        if (theme === 'gramlot-index') {
            const list = center.nav({class: 'index-sidebar'}).ul({class: 'index-list'});
            list.li().a('Documents', {href: '#documents', 'aria-current': 'page'});
            list.li().a('Settings', {href: '#settings'});
        }
        app.src.startSource(source.toTytx());
    }, theme);
    await page.locator('#bar-save button.toolbar-button').waitFor();
}

export async function exerciseMenus(page, scan, switchTheme, theme) {
    const leaveMenu = () => page.mouse.move(0, page.viewportSize().height - 1);
    const key = name => page.keyboard.press(name);
    const button = id => page.locator('#' + id + ' button#control').first();
    const focused = async id => assert.ok(await button(id).evaluate(el => el.matches(':focus-visible')), id);
    const hovered = async id => {
        await button(id).hover();
        assert.ok(await button(id).evaluate(el => el.matches(':hover')), id);
    };
    async function checkEntries(prefix) {
        assert.equal(await button(prefix + '-checked').getAttribute('aria-checked'), 'true');
        assert.ok(await button(prefix + '-disabled').isDisabled());
        assert.ok(await button(prefix + '-disabled').isVisible());
    }

    await checkEntries('bar');
    await checkEntries('rail');
    await scan('rest');
    await hovered('rail-save');
    await scan('rail-hover');
    await leaveMenu();
    // Enter both shadow trees by sequential keyboard navigation, without focusing a button by script.
    await key('Tab');
    await focused('bar-save');
    await key('Tab');
    await focused('rail-save');
    await key('ArrowDown');
    await focused('rail-checked');
    // Measure the opt-in outline without moving keyboard focus or changing selection.
    const outline = () => button('rail-checked').evaluate(el => getComputedStyle(el).outlineStyle);
    assert.equal(await outline(), 'none');
    await page.evaluate(() => document.documentElement.classList.add('gramlot-focus-ring'));
    await focused('rail-checked');
    assert.equal(await outline(), 'solid');
    await scan('rail-selected-focus');
    await hovered('bar-save');
    await scan('bar-hover');
    await leaveMenu();
    await key('Shift+Tab');
    await focused('bar-save');
    await key('ArrowRight');
    await key('ArrowLeft');
    await focused('bar-save');
    await scan('bar-focus');
    await key('ArrowRight');
    await focused('bar-checked');
    await scan('bar-selected-focus');
    await key('ArrowRight');
    await focused('bar-more');
    await key('Enter');

    for (const prefix of ['bar-popup', 'drop', 'context']) {
        if (prefix === 'drop') await page.locator('#drop button.arrow').click();
        if (prefix === 'context') await page.locator('#area').click({button: 'right'});
        await button(prefix + '-save').waitFor();
        await checkEntries(prefix);
        await scan(prefix + '-open');
        await hovered(prefix + '-save');
        await scan(prefix + '-hover');
        await leaveMenu();
        await key('Home');
        await key('ArrowDown');
        await focused(prefix + '-checked');
        await scan(prefix + '-selected-focus');
        await key('ArrowDown');
        await focused(prefix + '-more');
        await key('ArrowRight');
        const nested = prefix + '-nested';
        await focused(nested);
        const original = await button(nested).elementHandle();
        const focusedPaint = async state => {
            assert.ok(await original.isVisible(), 'The same submenu must stay open');
            await focused(nested);
            const styles = await scan(state);
            const text = styles.find(item => item.part === 'text' && item.focusVisible);
            assert.equal(text.selector, '#' + nested + ' button#control');
            // Ant keeps ordinary text neutral. The live focus ring carries the palette.
            const outline = styles.find(item => item.part === 'outline' && item.selector === text.selector);
            assert.ok(outline, 'The focused submenu must retain its visible outline');
            return [text.foreground, text.background, outline.foreground];
        };
        let paint = await focusedPaint(prefix + '-submenu');
        for (const change of theme === 'gramlot-index' ? ['palette'] : ['palette', 'mode']) {
            await switchTheme(change);
            const next = await focusedPaint(prefix + '-submenu-' + change);
            assert.notDeepEqual(next, paint, 'Open submenu did not follow ' + change);
            paint = next;
        }
        await switchTheme('reset');
        await key('Escape');
        await key('Escape');
        assert.ok(await button(prefix + '-save').isHidden());
    }
}
