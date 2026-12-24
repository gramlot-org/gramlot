import {sourceTarget} from '@genrojs/builders';
import {renderIcon} from '../icons.js';
import {NEWRECORD, DISMISS} from '../form-store.js';
import {Bag} from '@genrojs/bag';
import {randomId} from '../random-id.js';
import {GridStructure} from './grid-structure.js';
import {parseArithmetic} from './grid-formulas.js';

// User formulas are data, never inline JavaScript. Traverse the arithmetic
// syntax tree so that exponents in number literals are not field references.
function validateExpression(cell, fields, windowed) {
    const code = cell.formula.trim();
    if (code.length>2048) throw new Error('Formula too long.');
    const requireField = name => {
        if (!fields.has(name) && !Object.hasOwn(cell,'formula_'+name))
            throw new Error('Unknown field in '+cell.field+': '+name);
    };
    if (code === '#' || /^(?:\+=|%=)/.test(code)) {
        if (windowed) throw new Error('This formula needs all records in memory.');
        if (code !== '#') requireField(code.slice(2).trim());
        return;
    }
    const visit = node => {
        if (node.kind === 'name') requireField(node.value);
        if (node.kind === 'unary') visit(node.child);
        if (node.kind === 'binary') { visit(node.left); visit(node.right); }
    };
    visit(parseArithmetic(code,false,true));
}

const sessions = new WeakMap();
// Keep trusted declarations across local edits only. A server replacement starts a new lineage.
const declarations = new WeakMap();
const styles = ['width','format','columnset','align','white_space','max_height'];

function draft(struct, model, view, windowed) {
    const sortable = !windowed && !model.columns.some(c => c.hierarchical);
    const rows = new Bag(), sets = new Bag();
    for (const cell of struct.getItem('view_0.rows_0').getNodes()) {
        const a = cell.getAttr();
        const rank = view.criteria.findIndex(item => item.field === a.field);
        const row = new Bag({sort:rank < 0 ? 0 : (rank+1)*(view.criteria[rank].direction === 'd' ? -1 : 1),
            unsortable:!sortable || Boolean(a.check) || model.formulas.viewFields.has(a.field),field:a.field, dtype:a.dtype ?? 'T', name:a.name ?? a.field,
            key:cell.label, position:rows.length+1, formula:a.formula ?? '',
            existing:true,totalLocked:typeof a.totalize==='string'||!['N','L','R','B'].includes(a.dtype),fixed:a.calculated !== true, visible:!a.hidden, totalize:Boolean(a.totalize),
            locked:typeof a.totalize === 'string' ? 'fixed' : !['N','L','R','B'].includes(a.dtype) ? 'hidden' : null});
        row.setItem('ranges',struct.getItem('info.ranges.'+a.field)?.deepcopy() ?? new Bag());
        for (const key of styles) row.setItem(key,a[key] ?? null);
        rows.setItem(cell.label,row);
    }
    for (const set of struct.getItem('info.columnsets').getNodes()) {
        const {code,name,color,background} = set.getAttr();
        sets.setItem(set.label,new Bag({code,name:name ?? code,color:color ?? '',background:background ?? ''}));
    }
    return new Bag({rows, headers:new Bag({sets}), error:'',
        selected:null, windowed:Boolean(windowed)});
}

function configured(struct, data, palette) {
    const next = struct.deepcopy(), ranges=new Bag(), sets = new Bag(), cells = new Bag();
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


    const fields = new Set(rows.map(n=>n.staticValue.getItem('field')));
    rows.sort((a,b) => a.staticValue.getItem('position') - b.staticValue.getItem('position'));
    for (const node of rows) {
        const get = key => node.staticValue.getItem(key);
        const original = struct.getNode('view_0.rows_0.'+node.label);
        const attrs = original ? {...original.getAttr()} :
            {tag:'cell',field:get('field'),name:get('name'),dtype:get('dtype'),calculated:true};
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
        if (!get('locked')) attrs.totalize = Boolean(get('totalize'));
        if (attrs.calculated === true && attrs.formula !== get('formula')) {
            const formula = get('formula');
            validateExpression({...attrs,formula},fields,data.getItem('windowed'));
            attrs.formula = formula;
        }
        if (attrs.formula && original && attrs.formula === original.getAttr('formula')) {
            for (const other of struct.getItem('view_0.rows_0').getNodes()) {
                const f = other.getAttr('field');
                if (!fields.has(f) && new GridStructure(struct).formulas.definitions.get(attrs.field).references.has(f))
                    throw new Error(attrs.field+' requires '+f);
            }
        }
        if (get('ranges').length) ranges.setItem(attrs.field,get('ranges').deepcopy());
        cells.setItem(node.label,null,attrs);
    }
    next.setItem('info.ranges',ranges);
    next.setItem('info.columnsets',sets);
    next.setItem('view_0.rows_0',cells);
    const model = new GridStructure(next);
    palette.checkSelection(new Set(model.columns.map(column => column.field)));
    const order = [...sorting.keys()].sort((a,b) => a-b).map(k => sorting.get(k)).join(',');
    declarations.set(next,declarations.get(struct) ?? struct);
    return {next,order};
}

// Persist only editable presentation values. Never deserialize Source attributes,
// event handlers, bindings or server expressions from browser storage.
const properties = ['field','name','dtype','formula','position','sort',...styles];
const rangeKeys=['condition','color','background','bold','italic'];
const setKeys = ['code','name','background','color'];
const take = (row,keys) => Object.fromEntries(keys.map(k=>[k,row.getItem(k)]));
function viewDescriptor(data) {
    return {
        cells:data.getItem('rows').getNodes().map(n=>({...take(n.staticValue,properties),
            ranges:n.staticValue.getItem('ranges').getNodes().map(r=>take(r.staticValue,rangeKeys)),
            visible:n.staticValue.getItem('visible'),totalize:n.staticValue.getItem('totalize')})),
        sets:data.getItem('headers.sets').getNodes().map(n=>take(n.staticValue,setKeys))
    };
}
function restoreView(data,record) {
    const rows=data.getItem('rows'), sets=new Bag();
    const existing=new Map(rows.getNodes().map(n=>[n.staticValue.getItem('field'),n]));
    for (const [i,item] of record.sets.entries())
        sets.setItem('set_'+i,new Bag(Object.fromEntries(setKeys.map(k=>[k,item[k]]))));
    for (const item of record.cells) {
        const {field,formula,dtype}=item;
        const prior=existing.get(field);
        if (!prior && (!formula || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field) || field in Object.prototype || !['N','L','R'].includes(dtype)))
            throw new Error('Missing source column: '+field);
        const key=prior ? prior.label : 'calc_'+randomId();
        const row=prior ? prior.staticValue : new Bag({key,field,dtype,existing:true,fixed:false,locked:null,unsortable:data.getItem('windowed')});
        for (const k of ['name','position','sort','visible','totalize',...styles]) row.setItem(k,item[k]);
        if (!row.getItem('fixed')) row.setItem('formula',formula);
        const ranges=new Bag();
        for (const [i,rule] of (item.ranges ?? []).entries())
            ranges.setItem('r_'+i,new Bag(Object.fromEntries(rangeKeys.map(k=>[k,rule[k]]))));
        row.setItem('ranges',ranges);
        if (!prior) rows.setItem(key,row);
    }
    const keep=new Set(record.cells.map(c=>c.field));
    for (const [field,node] of existing) if (!keep.has(field)) rows.popNode(node.label);
    data.setItem('headers.sets',sets);
}

function registry(runtime) {
    if (!sessions.has(runtime)) {
        const group = 'configurator_' + randomId(), requests = new Map();
        class Logic {
            create(node) { return requests.get(node.getAttr('request')).create(); }
            remove(node) { requests.get(node.getAttr('request')).remove(); }
            commit(node) { return requests.get(node.getAttr('request')).commit(); }
        }
        runtime.logicRegistry.register(Logic,{group,resource:'gramlot:grid'});
        sessions.set(runtime,{group,requests});
    }
    return sessions.get(runtime);
}

// These controls edit the configurator draft, never the application's row data.
function columnControl(store, data) {
    return (grid, content, field, label) => {
        if (!['edit','visible','totalize'].includes(field)) return false;
        const row = () => data.getItem('rows').getNode(label).staticValue;
        const item = row();
        let control = content.firstElementChild;
        if (field === 'edit') {
            if (!control) {
                control = grid.ownerDocument.createElement('button');
                control.type = 'button';
                control.className = 'column-edit';
                const icon = grid.ownerDocument.createElement('span');
                renderIcon(grid, icon, 'edit');
                control.append(icon);
                control.addEventListener('click', () => store().requestLoad(label));
                content.append(control);
            }
            control.title = 'Edit '+item.getItem('name');
            control.setAttribute('aria-label',control.title);
        } else {
            if (!control) {
                control = grid.ownerDocument.createElement('input');
                control.type = 'checkbox';
                control.className = 'column-check';
                control.addEventListener('change', () => row().setItem(field,control.checked));
                content.append(control);
            }
            control.checked = item.getItem(field);
            control.disabled = field==='totalize' && item.getItem('totalLocked');
            control.setAttribute('aria-label',(field==='visible'?'Visible':'Total')+' '+item.getItem('name'));
        }
        return true;
    };
}

function content(dialog, group, id, store, data) {
    const tool = (bar,caption,icon,method) => bar.menuline({caption,icon,request:id,
        labelPosition:'beside',action:group+'.'+method});
    dialog = dialog.div({height:'100%',display:'flex',flex_direction:'column',min_height:0});
    const tabs = dialog.tabContainer({height:'100%',flex:1,min_height:0});
    const columns = tabs.contentPane({title:'Columns'}).frameGrid({
        storepath:'.rows',rowMode:'values',height:'100%',selectedLabel:'^.selected',selfDragRows:true});
    columns.grid.setAttr({nodeId:id+'_cells'});
    const bar = columns.toolbar;
    bar.spacer({flex:1});
    for (const [caption,icon,method] of [['Add column','new','create'],['Remove column','horizontal-rule','remove']])
        bar.menuline({caption,icon,request:id,labelPosition:'tooltip',action:group+'.'+method});
    const cells = columns.grid.struct();
    cells.column({field:'edit',name:'',title:'Edit column',width:'44px',align:'center'});
    cells.column({field:'name',name:'Heading',width:'165px',edit:true});
    for (const [field,name,width] of [['visible','Visible',68],['totalize','Total',58]])
        cells.column({field,name,width:width+'px',dtype:'B',align:'center'});
    cells.column({field:'width',name:'Width',width:'80px',edit:true});
    cells.column({field:'format',name:'Format',width:'95px',edit:true});
    cells.column({field:'columnset',name:'Column set',width:'110px',edit:true});
    cells.column({field:'field',name:'Field',width:'170px'});
    cells.column({field:'dtype',name:'Type',width:'55px',align:'center'});
    const form = columns.grid.linkedForm({frameCode:id,datapath:'.column',attachTo:dialog,
        store:'memory',identifier:'nodelabel',toolbar:'',dialog_title:'Column',dialog_width:'540px',dialog_height:"^.record.fixed:={}?'292px':'365px'",dialog_movable:true});
    // Reserve double-click for the Grid's inline editor.
    columns.grid.setAttr({connect_ondblclick:null});
    sourceTarget(columns.grid)._internal.columnControl=columnControl(store,data);
    sourceTarget(form.record).parentNode.setAttr({height:'100%'});
    form.record.setAttr({height:'100%'});
    const pages=form.record.tabContainer({height:'100%'});
    const section=title=>pages.contentPane({title}).div({padding:'16px',display:'grid',
        grid_template_columns:'repeat(2,minmax(0,1fr))',gap:'10px 14px',align_items:'end'});
    const general=section('General'), appearance=section('Appearance');
    const field = (parent,key,lbl,options={})=>parent.textbox({value:'^.'+key,lbl,width:'100%',live:true,...options});
    field(general,'name','Heading');
    field(general,'columnset','Column set');
    const identity=general.div({grid_column:'1 / -1',display:'flex',gap:'12px',hidden:'^.existing:=!{}',align_items:'center',padding:'4px 0'});
    identity.span('^.field',{mask:'Field: {}',font_family:'monospace',color:'var(--gramlot-text-secondary)'});
    identity.span('^.dtype',{mask:'Type: {}',color:'var(--gramlot-text-secondary)'});
    field(general.div({hidden:'^.existing'}),'field','Field');
    field(general.div({hidden:'^.existing'}),'dtype','Type');
    field(general.div({grid_column:'1 / -1',hidden:'^.fixed'}),'formula','Formula',{placeholder:'a * b'});
    general.div({hidden:'^.unsortable'}).numberTextBox({value:'^.sort',lbl:'Sort ± rank',width:'100%'});
    const flags=general.div({display:'flex',gap:'16px',align_items:'center'});
    flags.checkbox({value:'^.visible',label:'Visible'});
    flags.div({hidden:'^.totalLocked'}).checkbox({value:'^.totalize',label:'Total'});
    field(appearance,'width','Width');
    field(appearance,'format','Format');
    appearance.filteringSelect({value:'^.align',lbl:'Alignment',values:'start,center,end'});
    appearance.filteringSelect({value:'^.white_space',lbl:'White space',values:'normal,nowrap,pre-wrap'});
    field(appearance,'max_height','Max height');
    // Keep selection metadata outside the ordered collection of rules.
    const ruleForm=pages.contentPane({title:'Range'}).div({form:true,nodeId:id+'_rules',datapath:'.ranges',height:'100%'});
    const ranges=ruleForm.frameGrid({datapath:'#'+id+'_form.controller.rangeEditor',storepath:'#'+id+'_rules',rowMode:'values',
        height:'100%',toolbar:'addrow,delrow',addrow_defaults:{condition:'',color:'',background:'',bold:false,italic:false}});
    const rules=ranges.grid.struct();
    rules.column({field:'condition',name:'Condition',width:'230px',edit:true});
    for (const [field,name] of [['color','Text'],['background','Background']])
        rules.column({field,name,width:'104px',edit:{tag:'colorpicker'}});
    for (const [field,name] of [['bold','Bold'],['italic','Italic']])
        rules.column({field,name,width:'62px',dtype:'B',edit:{tag:'checkbox'}});
    ranges.bottom.div('Example: value < 1000',{padding:'8px'});
    form.bottom.div('^.controller.error',{role:'alert',padding:'0 16px'});
    const commands=form.bottom.menu({presentation:'bar',padding:'4px 10px',border_top:'1px solid var(--gramlot-border)'});
    commands.spacer({flex:1});
    tool(commands,'Save','save','commit');
    const headers = tabs.contentPane({title:'Column sets'});
    const sets=headers.frameGrid({datapath:'.headers',storepath:'.sets',rowMode:'values',height:'100%',
        toolbar:'addrow,delrow',addrow_defaults:{code:'',name:'',background:'',color:''}}).grid.struct();
    for (const [field,name] of [['code','Code'],['name','Heading'],['background','Background'],['color','Text color']])
        sets.column({field,name,width:'200px',edit:true});
    dialog.div('^.error',{role:'alert',style:'min-height:1.5em;color:var(--gramlot-danger,#bc3434)'});
}

// The adapter owns the result schema. Restore only presentation properties
// after the new grouping plan and its corresponding structure have arrived.
function loadGroupedView(app, source, path, palette, saved, id, revision) {
    const {plan,tree,counter,layout}=saved;
    const previous=app.data.getItem(path);
    const stop=()=>{
        clearTimeout(timeout);
        app.data.unsubscribe(id,{any:true});
    };
    const timeout=setTimeout(()=>{
        stop();
        app.toast('Grouped view did not finish loading.');
    },30000);
    function refresh() {
        const state=source.getRelativeData('.state');
        if (!state || state.getItem('revision')===revision || app.data.getItem(path)===previous) return;
        stop();
        if (state.getItem('tree')!==tree || state.getItem('counter')!==counter ||
            JSON.stringify(JSON.parse(state.getItem('plan')))!==JSON.stringify(JSON.parse(plan))) {
            app.toast('The grouping changed. Reopen the view menu.');
            return;
        }
        const structure=app.data.getItem(path);
        setTimeout(()=>{
            if (app.data.getItem(path)!==structure) return;
            try {
                const data=draft(structure,new GridStructure(structure),source._internal.gridCollectionView,source.getAttr('windowInfo'));
                restoreView(data,layout);
                app.data.setItem(path,configured(structure,data,palette).next);
            } catch (error) {
                app.toast(error.message);
            }
        },0);
    }
    app.data.subscribe(id,{any:refresh});
    app.publish({topic:'selection_branch',server:true},{tree,counter,plan,revision});
}

/** A transient Source subtree. The active structure is replaced only after validation. */
export async function openConfigurator(runtime, source, path, palette, action='edit') {
    const model = palette.structure;
    if (!model) return;
    const view = source._internal.gridCollectionView;
    const app = runtime.gramlot, {group,requests} = registry(runtime);
    const id = 'columns_'+randomId(), struct = app.data.getItem(path);
    if (action !== 'edit') {
        const browser=app.src.renderer.destination.ownerDocument.defaultView;
        const key='gramlot.grid.views.'+JSON.stringify([browser.location.pathname,source.getAttr('id') || source.fullpath]);
        const views=new Map(JSON.parse(browser.localStorage.getItem(key) || '[]'));
        const saving=action==='save';
        if (!saving && !views.size) throw new Error('No saved views for this grid.');
        const active=source.getRelativeData('._fieldsTree.viewName');
        const field={name:'view',lbl:'View name'};
        if (!saving) Object.assign(field,{tag:'select',values:[...views.keys()].join(',')});
        const title={load:'Load view',save:'Save view',delete:'Delete view'}[action];
        const answer=await runtime.askDialog.show(runtime.bindingFor(source),{title,fields:[field]},
            {view:views.has(active)?active:saving?'':views.keys().next().value});
        if (!answer) return;
        const name=answer.view?.trim();
        if (!name || /[:,\n]/.test(name)) throw new Error('Enter a view name without commas or colons.');
        if (app.data.getItem(path)!==struct) throw new Error('Grid changed. Reopen the view menu.');
        const report=source.getAttr('onDrop')==='gridFields.group' && source.getRelativeData('.state');
        if (saving && report) {
            const {tree,counter,plan}=report.asDict();
            views.set(name,{tree,counter,plan,layout:viewDescriptor(draft(struct,model,view,source.getAttr('windowInfo')))});
        } else if (saving) views.set(name,viewDescriptor(draft(struct,model,view,source.getAttr('windowInfo'))));
        else if (action==='delete') views.delete(name);
        else if (report) {
            loadGroupedView(app,source,path,palette,views.get(name),id,report.getItem('revision'));
        }
        else {
            const base=declarations.get(struct) ?? struct;
            const data=draft(base,model,view,source.getAttr('windowInfo'));
            restoreView(data,views.get(name));
            const {next,order}=configured(base,data,palette);
            if (!source.getAttr('windowInfo') && !model.columns.some(c=>c.hierarchical) && order!==view.sortedBy) view.sort(order);
            app.data.setItem(path,next);
        }
        if (action!=='load') browser.localStorage.setItem(key,JSON.stringify([...views]));
        if (action!=='delete' || active===name)
            source.setRelativeData('._fieldsTree.viewName',action==='delete'?'Base view':name);
        return;
    }
    const close = () => {
        if (!requests.delete(id)) return;
        unsubscribe();
        release();
        if (app.src.source.getNode(id)) app.src.source.popNode(id);
        if (app.data.getNode(id)) app.data.popNode(id);
    };
    const release = runtime.bindingFor(source).track(close);
    const data = draft(struct,model,view,source.getAttr('windowInfo'));
    const store = () => runtime.nodeIds.get(id+'_form')._internal.formStore;
    const columnView = () => runtime.nodeIds.get(id+'_cells')._internal.gridCollectionView;
    let unsubscribe = () => {}, pending=false, current=struct, last=JSON.stringify(viewDescriptor(data));
    function refresh() {
        if (pending) return;
        pending=true;
        queueMicrotask(()=>{
            pending=false;
            if (!requests.has(id)) return;
            if (!data.getItem('open')) return close();
            try {
                columnView().getRows(false).forEach((n,i)=>{
                    if (n.staticValue.getItem('position')!==i+1) n.staticValue.setItem('position',i+1);
                });
                const signature=JSON.stringify(viewDescriptor(data));
                if (signature===last) return;
                last=signature;
                if (app.data.getItem(path)!==current) throw new Error('Columns changed. Reopen the configurator.');
                const {next,order}=configured(struct,data,palette);
                if (!source.getAttr('windowInfo') && !model.columns.some(c=>c.hierarchical) && order!==view.sortedBy) view.sort(order);
                app.data.setItem(path,next);
                current=next;
                data.setItem('error','');
            } catch(error) { data.setItem('error',error.message); }
        });
    }
    async function create() {
        const form=store();
        if (!await form.requestLoad(NEWRECORD)) return;
        const row=form.session.data;
        for (const [key,value] of Object.entries({dtype:'N',width:'130px',sort:0,visible:true,totalize:false,
            position:data.getItem('rows').length+1,fixed:false,unsortable:data.getItem('windowed')})) row.setItem(key,value);
    }
    async function commit() {
        const form=store(), row=form.session.data, key=form.getCurrentPkey();
        try {
            const check=data.deepcopy(), rows=check.getItem('rows');
            if (key===NEWRECORD) {
                const field=row.getItem('field');
                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field || '') || field in Object.prototype ||
                    rows.getNodes().some(n=>n.staticValue.getItem('field')===field)) throw new Error('Enter a unique field name.');
                if (!['N','R','L'].includes(row.getItem('dtype'))) throw new Error('Choose N, L or R.');
                row.setItem('existing',true);
            }
            if (!row.getItem('fixed') && !row.getItem('formula')?.trim()) throw new Error('Enter a formula.');
            rows.setItem(key===NEWRECORD?'calc_'+randomId():key,row.deepcopy());
            configured(struct,check,palette);
            if (await form.save()) await form.requestLoad(DISMISS);
            else {
                if (key===NEWRECORD) row.setItem('existing',false);
                const errors=form.session.errorEntries.map(e=>e.message);
                if (errors.length) form.setControllerData('error',errors.join(' '));
            }
        } catch(error) {
            if (key===NEWRECORD) row.setItem('existing',false);
            form.setControllerData('error',error.message);
        }
    }
    function remove() {
        const key=data.getItem('selected'), rows=data.getItem('rows');
        if (!key || !rows.getNode(key)) {data.setItem('error','Select a column first.');return;}
        try {
            const report = source.getAttr('onDrop')==='gridFields.group' && source.getRelativeData('.state');
            if (report && !key.startsWith('calc_')) {
                if (app.data.getItem(path)!==current) throw new Error('Columns changed. Reopen the configurator.');
                if (key==='path') throw new Error('Switch to Flat to remove a grouping level.');
                const {tree,counter,revision,plan}=report.asDict();
                let d=0,m=0;
                const next=JSON.parse(plan).filter(item=>{
                    const dimension=['break','join','date','year','month','day'].includes(item.mode);
                    return (dimension?'d'+d++:'m'+m++)!==key;
                });
                const first=next.find(item=>['break','join','date','year','month','day'].includes(item.mode));
                if (!first || first.mode==='join' || first.noBreak) throw new Error('Keep a grouping level.');
                app.publish({topic:'selection_branch',server:true},
                    {plan:JSON.stringify(next),tree,counter:counter && key!=='nrows',revision});
                close();
                return;
            }
            const copy=data.deepcopy();
            copy.getItem('rows').popNode(key);
            configured(struct,copy,palette);
            rows.popNode(key);
            data.setItem('selected',null);
        } catch(error) {data.setItem('error',error.message);}
    }
    requests.set(id,{close,create,remove,commit});
    try {
        data.setItem('open',true);
        app.data.setItem(id,data);
        const builder = app.src.createPageBuilder();
        const dialog = builder.root.floatingPane({nodeId:id,datapath:id,class:'gramlot-grid-configurator',
            title:'Grid configurator',open:'^.open',movable:true,resizable:true,
            collapsible:false,width:'min(900px,94vw)',height:'min(440px,70vh)'});
        dialog.frame.center.setAttr({padding:'4px 8px 8px',overflow:'auto'});
        content(dialog.frame.center,group,id,store,data);
        app.src.source.setItem(id,app.src.prepareSource(builder.source));
        const off=columnView().subscribe(refresh);
        data.subscribe(id,{any:refresh});
        unsubscribe=()=>{off();data.unsubscribe(id,{any:true});};
    } catch (error) {
        close();
        throw error;
    }
}
