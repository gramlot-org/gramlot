import {Bag} from '@genrojs/bag';
import {gridText} from './grid-messages.js';
import {gridSearch} from './grid-search.js';
import {gridColumnPalette} from './grid-column-palette.js';
import {DragDropPolicy} from '../renderer/drag-drop-policy.js';

const grids = new WeakMap();
const restores = new WeakMap();
const installed = new WeakSet();

class GridMenu {
    opening(menu, context) {
        return grids.get(menu.parentNode).prepare(menu, context);
    }
    restore(line) {
        restores.get(line)();
    }
    run(line, context) {
        const grid = grids.get(line.parentNode.parentNode);
        grid.run(line, context).catch(error => grid.runtime.gramlot.toast(error.message));
    }
}

// Read the frame's declared tools, never commands belonging to nested frames.
function toolbar(source) {
    const commands = new Map();
    function visit(node) {
        if (node.nodeTag === 'searchBox') commands.set('search', node);
        if (!['menu','menuline'].includes(node.nodeTag)) return;
        const command = node.getAttr('command');
        if (command && !commands.has(command)) commands.set(command, node);
        if (node.staticValue instanceof Bag) node.staticValue.getNodes().forEach(visit);
    }
    const bar = source.getAttr('frameTarget') && source.parentNode.parentNode.value.getNode('top.bar');
    if (bar) visit(bar);
    return commands;
}

export function attachGridMenu(tools, host, context) {
    const {source, runtime} = tools;
    // The standard menu belongs to the Grid command group installed at page bootstrap.
    if (!runtime.gramlot.commands.get('grid:lineNumbers')) return;
    const children = source.staticValue instanceof Bag ? source.staticValue.getNodes() : [];
    const existing = children.find(node => node.nodeTag === 'menu' && node.getAttr('modifiers') == null);
    if (existing && existing.getAttr('onOpeningMenu') !== 'gridMenu.opening') return;
    if (!installed.has(runtime)) {
        runtime.logicRegistry.register(GridMenu, {group:'gridMenu', resource:'gramlot:grid'});
        installed.add(runtime);
    }
    const tr = key => gridText(host.document, key);
    const commands = toolbar(source);
    const editable = () => host.columns().filter(c => c.edit && !c.editDisabled && !c.calculated && !c.check);
    function enabled(node) {
        for (; node && node.nodeTag !== 'framePane'; node = node.parentNode) {
            const [, attrs] = node.rootBuilder.runtimeValues(node);
            if (attrs.hidden || attrs.disabled) return false;
        }
        return true;
    }
    const add = commands.get('grid:addrow');
    const canPaste = () => add && add.label === 'addrow' && enabled(add) && !source.getAttr('windowInfo') && editable().length > 0;
    const configure = commands.get('grid:configuratorPalette') ?? commands.get('grid:configurable');

    const palette = gridColumnPalette(source);
    function outside(event) {
        return !event.composedPath().some(el => {
            const record = runtime.renderer.elements.get(el);
            return el.matches?.('gramlot-grid,input,textarea,select,[contenteditable=true]') ||
                (record && DragDropPolicy.isTarget(record.resolved));
        });
    }
    function setHidden(field, hidden) {
        try { palette.setColumnHidden(field, hidden); }
        catch (error) { runtime.gramlot.toast(error.message); }
    }
    host.interaction.columnMenu = {outside, setHidden};
    function updateColumns(parent) {
        const structure = palette.structure;
        if (!structure) return parent.setAttr({hidden:true});
        const columns = structure.columnPalette().flatMap(c => c.columns ?? [c]).filter(c => c.hidden);
        parent.setAttr({hidden:!columns.length});
        const menu = parent.value.getNode('columns');
        for (const child of [...menu.value.getNodes()]) menu.value.popNode(child.label);
        const builder = menu.builder.wrapSource(menu);
        columns.forEach(({field,name}, index) => {
            const label = 'show_' + index;
            builder.menuline({node_label:label, caption:name, action:'gridMenu.restore'});
            const node = menu.value.getNode(label);
            restores.set(node, () => {
                if (palette.structure === structure) setHidden(field, false);
            });
            const line = runtime.renderer.getDomNode(node);
            line.draggable = true;
            line.addEventListener('dragstart', event => {
                if (palette.structure !== structure) return event.preventDefault();
                host.interaction.restoreDrag(event, field, name);
                host.document.defaultView.requestAnimationFrame(() => line.menuOwner?.closeChain(false));
            });
        });
    }

    function prepare(menu, {row, field, originalContextTarget}) {
        if (originalContextTarget.closest?.('input,textarea,select,[contenteditable=true]')) return false;
        const line = key => menu.value.getNode('context_' + key);
        for (const code of ['export','printRows','chart','configuratorPalette']) {
            const original = code === 'configuratorPalette' ? configure : commands.get('grid:' + code);
            if (original) line(code).setAttr({hidden:!enabled(original)});
        }
        updateColumns(line('restore'));
        line('copyCell').setAttr({disabled:row == null || !field});
        line('copyRows').setAttr({disabled:!host.selected().length});
        line('pasteRows').setAttr({hidden:!canPaste()});
        line('lineNumbers').setAttr({checked:!!(host.parameters().rowHeaders || host.parameters().rowResize), disabled:!!host.parameters().rowResize});
        return true;
    }
    async function run(line, {originalContextTarget, event}) {
        const code = line.getAttr('code');
        const clipboard = host.document.defaultView.navigator.clipboard;
        if (code === 'copyCell') return clipboard.writeText(originalContextTarget.closest('td').textContent.trim());
        if (code === 'copyRows') return clipboard.writeText(tools.rowsBag(host.selected()).toTytx());
        if (code === 'pasteRows') {
            if (!canPaste()) return;
            const rows = Bag.fromTytx(await clipboard.readText());
            if (!canPaste() || !runtime.renderer.attached(source)) return;
            const fields = editable().map(c => c.field);
            for (const row of rows.getNodes()) {
                const values = row.staticValue instanceof Bag ? row.staticValue.asDict() : row.getAttr();
                const data = Object.fromEntries(fields.filter(key => Object.hasOwn(values,key)).map(key => [key,values[key]]));
                if (Object.keys(data).length) tools.addRow({...add.getAttr('parameters')?.defaults, ...data});
            }
            return;
        }
        if (code === 'search') {
            const search = gridSearch(source);
            const {view} = search;
            const answer = await runtime.askDialog.show(runtime.bindingFor(source),
                {title:tr('Search…'), fields:[{name:'value',lbl:tr('All columns')}]}, {value:view.filter?.value ?? ''});
            if (answer && view && view === search.view) {
                const value = answer.value ?? '';
                view.applyFilter(value.trim() ? {value, columns:search.columns.map(c => c.field), dtype:'T',
                    locale:context.locale, timeZone:context.timeZone} : null);
            }
            return;
        }
        // A standalone Grid has no frame recipient. Use its own command subscription.
        if (['lineNumbers','printRows','export','configuratorPalette'].includes(code))
            source.publish(code, {command:'grid:' + code, target:source, parameters:line.getAttr('parameters'), modifiers:{shift:event.shiftKey}});
    }
    grids.set(source, {prepare, run, runtime});
    if (existing) return;
    const menu = source.builder.wrapSource(source).menu({onOpeningMenu:'gridMenu.opening'});
    function item(code, caption, command=false) {
        const attrs = {node_label:'context_' + code, caption:tr(caption), code};
        if (command) {
            const name = 'grid:' + code;
            attrs.parameters = code === 'configuratorPalette' ? {action:'edit'} : commands.get(name)?.getAttr('parameters') ?? {};
            if (source.getAttr('frameTarget')) attrs.command = name;
        }
        if (!attrs.command) attrs.action = 'gridMenu.run';
        menu.menuline(attrs);
    }
    if (configure || source.getAttr('viewStore')) item('configuratorPalette','Configure grid',true);
    menu.menuline({node_label:'context_restore', caption:tr('Add column'), hidden:true}).menu({node_label:'columns'});
    if (commands.has('grid:chart')) item('chart','Chart',true);
    item('export','Export',true);
    item('printRows','Print',true);
    menu.menuline('-');
    item('copyCell','Copy cell');
    item('copyRows','Copy selected rows');
    item('pasteRows','Paste rows');
    if (!commands.has('search') && !source.getAttr('windowInfo')) item('search','Search…');
    item('lineNumbers','Line numbers',true);
}
