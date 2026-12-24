import {Bag} from '@genrojs/bag';
import {randomId} from '../random-id.js';
import {GridStructure} from './grid-structure.js';
import {parseArithmetic} from './grid-formulas.js';

const sessions = new WeakMap();
const styles = ['width','format','columnset','align','white_space','max_height'];

function draft(struct, model, view, windowed) {
    const sortable = !windowed && !model.columns.some(c => c.hierarchical);
    const rows = new Bag(), sets = new Bag();
    for (const cell of struct.getItem('view_0.rows_0').getNodes()) {
        const a = cell.getAttr();
        const rank = view.criteria.findIndex(item => item.field === a.field);
        const row = new Bag({sort:rank < 0 ? 0 : (rank+1)*(view.criteria[rank].direction === 'd' ? -1 : 1),
            unsortable:!sortable || Boolean(a.check) || model.formulas.viewFields.has(a.field),field:a.field, dtype:a.dtype ?? 'T', name:a.name ?? a.field,
            visible:!a.hidden, position:(rows.length+1)*10, formula:a.formula ?? '',
            fixed:a.calculated !== true, totalize:Boolean(a.totalize),
            locked:typeof a.totalize === 'string' || !['N','L','R'].includes(a.dtype)});
        for (const key of styles) row.setItem(key,a[key] ?? '');
        rows.setItem(cell.label,row);
    }
    for (const set of struct.getItem('info.columnsets').getNodes()) {
        const {code,name,color,background} = set.getAttr();
        sets.setItem(set.label,new Bag({code,name:name ?? code,color:color ?? '',background:background ?? ''}));
    }
    return new Bag({rows,headers:new Bag({sets}),error:''});
}

function configured(struct, data, palette) {
    const next = struct.deepcopy(), sets = new Bag(), cells = new Bag();
    for (const node of data.getItem('headers.sets').getNodes()) {
        const get = key => node.staticValue.getItem(key);
        const code = get('code');
        if (!code || !/^[a-zA-Z][\w-]*$/.test(code) || sets.getNode(code)) throw new TypeError('Use a unique column set code.');
        const attrs = {tag:'columnset',code,name:get('name') || code};
        for (const key of ['background','color']) if (get(key)) attrs[key] = get(key);
        sets.setItem(code,null,attrs);
    }
    const rows = [...data.getItem('rows').getNodes()];
    const sorting = new Map();
    rows.sort((a,b) => a.staticValue.getItem('position') - b.staticValue.getItem('position'));
    for (const node of rows) {
        const get = key => node.staticValue.getItem(key);
        const attrs = {...next.getNode('view_0.rows_0.'+node.label).getAttr()};
        if (!Number.isInteger(get('position')) || !get('name')?.trim()) throw new TypeError('Enter a position and heading for each column.');
        const sort = get('sort');
        if (sort && !get('unsortable')) {
            if (!Number.isSafeInteger(sort) || sorting.has(Math.abs(sort))) throw new TypeError('Use a unique sort priority for each column.');
            sorting.set(Math.abs(sort),attrs.field + (sort > 0 ? ':a' : ':d'));
        }
        attrs.name = get('name');
        attrs.hidden = !get('visible');
        for (const key of styles) {
            if (get(key)) attrs[key] = get(key);
            else delete attrs[key];
        }
        if (!get('locked')) attrs.totalize = get('totalize');
        if (attrs.calculated === true && attrs.formula !== get('formula')) {
            const formula = get('formula');
            parseArithmetic(formula);
            attrs.formula = formula;
        }
        cells.setItem(node.label,null,attrs);
    }
    next.setItem('info.columnsets',sets);
    next.setItem('view_0.rows_0',cells);
    const model = new GridStructure(next);
    palette.checkSelection(new Set(model.columns.map(column => column.field)));
    const order = [...sorting.keys()].sort((a,b) => a-b).map(k => sorting.get(k)).join(',');
    return {next,order};
}

function registry(runtime) {
    if (!sessions.has(runtime)) {
        const group = 'configurator_' + randomId(), requests = new Map();
        class Logic {
            apply(node) { requests.get(node.getAttr('request')).apply(); }
            cancel(node) { requests.get(node.getAttr('request'))?.close(); }
        }
        runtime.logicRegistry.register(Logic,{group,resource:'gramlot:grid'});
        sessions.set(runtime,{group,requests});
    }
    return sessions.get(runtime);
}

function content(dialog, group, id) {
    dialog.h2('Grid configurator',{id:id+'_title',style:'margin:0 0 12px;font-size:1.15em'});
    const tabs = dialog.tabContainer({height:'min(50vh,380px)'});
    const column = (cells,field,name,width,edit=true,dtype='T',extra={}) =>
        cells.column({field,name,width:width+'px',dtype,...(edit ? {edit:true} : {}),...extra});
    const sheet = title => tabs.contentPane({title}).grid({storepath:'.rows',rowMode:'values',height:'100%'}).struct();
    let cells = sheet('Columns');
    column(cells,'visible','Visible',80,true,'B');
    column(cells,'position','Position',86,true,'L');
    column(cells,'field','Field',135,false);
    column(cells,'dtype','Type',62,false);
    column(cells,'name','Heading',180);
    column(cells,'width','Width',90);
    column(cells,'columnset','Column set',124);
    column(cells,'totalize','Total',70,true,'B',{editDisabled:'^#ROW.locked'});
    const headers = tabs.contentPane({title:'Column sets'});
    cells = headers.frameGrid({datapath:'.headers',storepath:'.sets',rowMode:'values',height:'100%',
        toolbar:'addrow,delrow',addrow_defaults:{code:'',name:'',background:'',color:''}}).grid.struct();
    for (const [field,name] of [['code','Code'],['name','Heading'],['background','Background'],['color','Text color']]) column(cells,field,name,200);
    cells = sheet('Advanced');
    column(cells,'field','Field',150,false);
    column(cells,'sort','Sort ± rank',106,true,'L',{editDisabled:'^#ROW.unsortable'});
    column(cells,'formula','Formula',210,true,'T',{editDisabled:'^#ROW.fixed'});
    column(cells,'format','Format',120);
    column(cells,'align','Alignment',120);
    column(cells,'white_space','White space',126);
    column(cells,'max_height','Max height',120);
    dialog.div('^.error',{role:'alert',style:'min-height:1.5em;color:var(--gramlot-danger,#bc3434)'});
    const actions = dialog.div({display:'flex',justify_content:'flex-end',gap:'8px'});
    actions.html_button('Cancel',{type:'button',request:id,connect_onclick:group+'.cancel'});
    actions.html_button('Apply',{type:'button',request:id,connect_onclick:group+'.apply'});
}

/** A transient Source subtree. The active structure is replaced only after validation. */
export function openConfigurator(runtime, source, path, palette) {
    const model = palette.structure;
    if (!model) return;
    const view = source._internal.gridCollectionView;
    const app = runtime.gramlot, {group,requests} = registry(runtime);
    const id = 'columns_'+randomId(), struct = app.data.getItem(path);
    const close = () => {
        if (!requests.delete(id)) return;
        release();
        if (app.src.source.getNode(id)) app.src.source.popNode(id);
        if (app.data.getNode(id)) app.data.popNode(id);
    };
    const release = runtime.bindingFor(source).track(close);
    const apply = () => {
        try {
            if (palette.structure !== model) throw new TypeError('Columns changed. Reopen the configurator.');
            const {next,order} = configured(struct,app.data.getItem(id),palette);
            if (!source.getAttr('windowInfo') && !model.columns.some(c=>c.hierarchical) && order !== view.sortedBy) view.sort(order);
            app.data.setItem(path,next);
            close();
        } catch (error) {
            app.data.setItem(id+'.error',error.message);
        }
    };
    requests.set(id,{apply,close});
    try {
        app.data.setItem(id,draft(struct,model,view,source.getAttr('windowInfo')));
        const builder = app.src.createPageBuilder();
        const dialog = builder.root.html_dialog({nodeId:id,datapath:id,request:id,class:'gramlot-grid-configurator',
            connect_oncancel:group+'.cancel',connect_onclose:group+'.cancel','aria-labelledby':id+'_title',
            style:'width:min(920px,90vw);border:1px solid var(--gramlot-border);border-radius:8px;padding:16px;font:inherit;'});
        content(dialog,group,id);
        app.src.source.setItem(id,app.src.prepareSource(builder.source));
        app.dom.getDomNode(runtime.nodeIds.get(id)).showModal();
    } catch (error) {
        close();
        throw error;
    }
}
