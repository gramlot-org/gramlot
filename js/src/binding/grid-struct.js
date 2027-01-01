import {textStyles,setStyles} from '../components/grid-presentation.js';
import {Bag} from '@genrojs/bag';
import {SourceBag} from '@genrojs/builders';
import {GridStructure} from '../components/grid-structure.js';
import {cellTemplateDefinition} from '../components/grid-cell-template.js';

/** Convert declarative Source into the one ordinary-Data structure schema. */
function structureData(source, editors, templates) {
    const data = new Bag(), cells = new Bag(), groups = new Bag();
    data.setItem('view_0', new Bag(), {tag:'view'});
    data.getItem('view_0').setItem('rows_0', cells, {tag:'rows'});
    data.setItem('info', new Bag());
    data.getItem('info').setItem('columnsets', groups);
    const addColumn = (node, group = null) => {
        node.builder.validateNode(node);
        if (node.nodeTag === 'subBagCell') {
            if (!(node.staticValue instanceof SourceBag)) throw new TypeError('subBagCell requires editor controls');
            const field=node.getAttr('field');
            if (source.parentNode.parentNode.getAttr('rowMode') !== 'values') throw new TypeError('subBagCell requires rowMode values');
            if (editors) {
                const labels=new Map();
                for (const control of node.staticValue.traverse()) {
                    const value=control.getAttr('value'), label=control.getAttr('lbl');
                    if (label && typeof value==='string' && value.startsWith('^.')) labels.set(value.slice(2),label);
                }
                editors.set(field,{field,labels,title:node.getAttr('name') ?? field,template:node.staticValue.toTytx()});
            }
        } else if (node.nodeTag !== 'column') throw new TypeError('grid column must be a scalar declaration');
        else if (node.staticValue != null) {
            const children = node.staticValue instanceof SourceBag ? node.staticValue.getNodes() : [];
            if (children.length !== 1 || children[0].nodeTag !== 'cellTemplate') throw new TypeError('grid column accepts one cellTemplate only');
            node.builder.validateNode(children[0]);
            const definition = cellTemplateDefinition(node, children[0], source.parentNode.parentNode.getAttr('rowMode'));
            templates?.set(definition.field, definition);
        }
        const attrs = {tag:'cell'};
        const keys = [...textStyles,'field', 'field_getter', 'name', 'title', 'dtype', 'width', 'align', 'format', 'white_space', 'max_height', 'edit', 'editDisabled', 'check', 'checked', 'checkedField', 'checkStateField', 'hierarchical',
            'formula', 'calculated', 'hidden', 'subtotal', 'totalize', 'footer_value', 'footer_format',
            ...Object.keys(node.getAttr()).filter(key => key.startsWith('formula_') || key.startsWith('range_') || key.startsWith('edit_'))];
        for (const key of keys) {
            if (node.getAttr(key) != null) attrs[key] = node.getAttr(key);
        }
        const label = `cell_${attrs.field}`;
        if (cells.getNode(label)) throw new TypeError(`Duplicate grid field: ${attrs.field}`);
        if (group !== null) attrs.columnset = group;
        cells.setItem(label, null, attrs);
    };
    for (const node of source.getNodes()) {
        if (node.nodeTag === 'column' || node.nodeTag === 'subBagCell') addColumn(node);
        else if (node.nodeTag === 'colgroup') {
            node.builder.validateNode(node);
            if (!(node.staticValue instanceof SourceBag)) throw new TypeError('grid colgroup requires column declarations');
            const code = node.getAttr('code');
            if (groups.getNode(code)) throw new TypeError(`Duplicate grid colgroup: ${code}`);
            const attrs = {tag:'columnset', code, name:node.getAttr('name') ?? code};
            for (const key of setStyles) if (node.getAttr(key) != null) attrs[key] = node.getAttr(key);
            groups.setItem(code, null, attrs);
            for (const column of node.staticValue.getNodes()) addColumn(column, code);
        } else throw new TypeError('grid struct accepts column, subBagCell and colgroup only');
    }
    return data;
}

/** Validate before DataInstaller writes any setters in the incoming branch. */
export function validateGridDeclaration(node) {
    if (node._getMeta('gramlot_component')?.parameters?.structpath) {
        const children = node.staticValue instanceof SourceBag ? node.staticValue.getNodes().filter(child => child.nodeTag !== 'menu') : [];
        if (children.some(child => !child._getMeta('gridStruct')) || children.length > 1) throw new TypeError('grid accepts one struct declaration');
        if (children.length && node.getAttr('structpath') != null) throw new TypeError('grid requires structpath or nested struct, not both');
        if (!children.length && !node.getAttr('structpath')) throw new TypeError('grid requires structpath or nested struct');
        if (!['values', 'attributes'].includes(node.getAttr('rowMode'))) throw new TypeError('grid rowMode must explicitly be values or attributes');
    }
    if (!node._getMeta('gridStruct')) return;
    if (!node.parentNode?._getMeta('gramlot_component')?.parameters?.structpath) throw new TypeError('struct requires a grid parent');
    if (!(node.staticValue instanceof SourceBag)) throw new TypeError('grid struct requires column declarations');
    new GridStructure(structureData(node.staticValue));
}

/**
 * DataInstaller consumes this declaration after its one ordinary Data write: the structure goes to
 * the private area of its grid, `<workspaceDatapath>.struct`, whose name derives from the grid node.
 */
export function installGridStruct(node, data) {
    const editors=new Map(), templates=new Map();
    const value = structureData(node.staticValue,editors,templates);
    if (editors.size) node.parentNode._internal.subBagCells=editors;
    node.parentNode._internal.cellTemplates=templates;
    new GridStructure(value);
    const path = `${node.parentNode.workspaceDatapath}.struct`;
    data.setItem(path, value, null, '>', false, true, node);
    node.parentNode.setAttr({structpath: path}, false);
    node.setValue(null, false);
}
