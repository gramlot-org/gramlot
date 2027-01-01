import {parseSort} from '../stores/bag-collection-view.js';
import {cellText} from './grid-rows.js';
import {gridText} from './grid-messages.js';
import {cellRanges,textStyles,cellStyles,headerStyles,setStyles,ruleKeys} from './grid-presentation.js';
import {styleCell} from './grid-style-editor.js';
import {sourceTarget} from '@genrojs/builders';
import {renderIcon} from '../icons.js';
import {NEWRECORD, DISMISS} from '../form-store.js';
import {Bag} from '@genrojs/bag';
import {randomId} from '../random-id.js';
import {GridStructure} from './grid-structure.js';
import {parseArithmetic,typedFormula} from './grid-formulas.js';

// User formulas are data, never inline JavaScript. Traverse the arithmetic
// syntax tree so that exponents in number literals are not field references.
function validateExpression(cell, fields, windowed, tr) {
    const code = cell.formula.trim();
    if (code.length>2048) throw new Error(tr('Formula too long.'));
    if (['B','T','D'].includes(cell.dtype)) {
        const names=new Map(fields);
        for (const key of Object.keys(cell)) if (key.startsWith('formula_')) names.set(key.slice(8),undefined);
        typedFormula(code,cell.dtype,names);
        return;
    }
    const requireField = name => {
        if (!fields.has(name) && !Object.hasOwn(cell,'formula_'+name))
            throw new Error(tr('Unknown field in {column}: {field}', {column:cell.field, field:name}));
    };
    if (code === '#' || /^(?:\+=|%=)/.test(code)) {
        if (windowed) throw new Error(tr('This formula needs all records in memory.'));
        if (code !== '#') requireField(code.slice(2).trim());
        return;
    }
    visitFields(parseArithmetic(code,false,true),requireField);
}

function visitFields(node, visit) {
    if (node.kind==='name') visit(node.value);
    if (node.kind==='unary') visitFields(node.child,visit);
    if (node.kind==='binary') { visitFields(node.left,visit); visitFields(node.right,visit); }
}

const formulaTypes = ['N','L','R','T','D','B'];
const sessions = new WeakMap();
// Keep trusted declarations across local edits only. A server replacement starts a new lineage.
const declarations = new WeakMap();
const styles = [...cellStyles,'title','footer_value','footer_format','format','columnset','align','white_space','max_height'];

// Only the editor uses nested Bags. Grid attributes and saved layouts stay flat.
const cellPath = key => textStyles.includes(key) ? 'styles_cells.'+key : key;
const setPath = key => key.startsWith('cells_') ? 'styles_cells.'+key.slice(6)
    : headerStyles.includes(key) ? 'styles_columnset.'+key : key;
const take = (row,keys,path=cellPath) => Object.fromEntries(keys.map(k=>[k,row.getItem(path(k))]));
// Native color controls require text. Unset choice fields have no selected option.
const emptyStyle = key => ['color','background','cells_color','cells_background'].includes(key) ? '' : null;
function setDraft(attrs) {
    const row=new Bag({code:attrs.code,name:attrs.name ?? attrs.code});
    for (const key of setStyles) row.setItem(setPath(key),attrs[key] ?? emptyStyle(key));
    return row;
}
function ruleDraft(rule) {
    const row=new Bag();
    for (const key of ruleKeys) row.setItem(cellPath(key),rule[key] ?? emptyStyle(key));
    return row;
}

function draft(struct, model, view, context) {
    const windowed = Boolean(context.sourceNode.getAttr('windowInfo'));
    const info = windowed && context.getStaticData(context.attrDatapath('windowInfo'));
    const sortable = (!windowed || (info && context.sourceNode.getAttr('sortRequest'))) && !model.columns.some(c => c.hierarchical);
    const criteria = info ? parseSort(info.getItem('sortedBy')) : view.criteria;
    const rows = new Bag(), sets = new Bag();
    for (const cell of struct.getItem('view_0.rows_0').getNodes()) {
        const a = cell.getAttr();
        const rank = criteria.findIndex(item => item.field === a.field);
        const row = new Bag({sort:rank < 0 ? 0 : (rank+1)*(criteria[rank].direction === 'd' ? -1 : 1),
            unsortable:!sortable || Boolean(windowed && a.formula) || Boolean(a.check) || model.formulas.viewFields.has(a.field),field:a.field, dtype:a.dtype ?? 'T', name:a.name ?? a.field,
            key:cell.label, position:rows.length+1, formula:a.formula ?? '',
            subtotal:Boolean(a.subtotal),subtotalLocked:['N','L','R'].includes(a.dtype)||Boolean(windowed && a.formula),existing:true,totalLocked:typeof a.totalize==='string'||!['N','L','R','B'].includes(a.dtype),fixed:a.calculated !== true, visible:!a.hidden, totalize:Boolean(a.totalize),
            locked:typeof a.totalize === 'string' ? 'fixed' : !['N','L','R','B'].includes(a.dtype) ? 'hidden' : null});
        const rules=new Bag();
        for (const r of cellRanges(a,struct.getItem('info.ranges'))?.getNodes() ?? [])
            rules.setItem(r.label,ruleDraft(r.staticValue.asDict()));
        row.setItem('ranges',rules);
        for (const key of styles) row.setItem(cellPath(key),a[key] ?? emptyStyle(key));
        rows.setItem(cell.label,row);
    }
    for (const set of struct.getItem('info.columnsets').getNodes()) {
        sets.setItem(set.label,setDraft(set.getAttr()));
    }
    return new Bag({rows, headers:new Bag({sets}), error:'',
        selected:null, windowed:Boolean(windowed)});
}

function configured(struct, data, palette, tr, app) {
    function style(key,value) {
        if (typeof value !== 'string') throw new TypeError(tr('Invalid style.'));
        if (key.endsWith('background') && !/^(?:#[\da-f]{3,4}|#[\da-f]{6}|#[\da-f]{8}|[a-z]+|(?:rgb|hsl)a?\([\d.,% /+-]+\)|var\(--[\w-]+\))$/i.test(value))
            throw new TypeError(tr('Invalid style.'));
        return value;
    }
    const next = struct.deepcopy(), ranges=new Bag(), sets = new Bag(), cells = new Bag();
    for (const node of data.getItem('headers.sets').getNodes()) {
        const get = key => node.staticValue.getItem(setPath(key));
        const code = get('code');
        if (!code || !/^[a-zA-Z][\w-]*$/.test(code) || sets.getNode(code)) throw new TypeError(tr('Use a unique column set code.'));
        const attrs = {tag:'columnset',code,name:get('name') || code};
        for (const key of setStyles) if (get(key)) attrs[key] = style(key,get(key));
        sets.setItem(code,null,attrs);
    }
    const rows = [...data.getItem('rows').getNodes()];
    const sorting = new Map();
    const fields = new Map(rows.map(n=>[n.staticValue.getItem('field'),n.staticValue.getItem('dtype')]));
    rows.sort((a,b) => a.staticValue.getItem('position') - b.staticValue.getItem('position'));
    for (const node of rows) {
        const get = key => node.staticValue.getItem(cellPath(key));
        const original = struct.getNode('view_0.rows_0.'+node.label);
        const attrs = original ? {...original.getAttr()} :
            {tag:'cell',field:get('field'),name:get('name'),dtype:get('dtype'),calculated:true};
        if (!Number.isInteger(get('position')) || !get('name')?.trim()) throw new TypeError(tr('Enter a position and heading for each column.'));
        const sort = get('sort');
        if (sort && !get('unsortable')) {
            if (!Number.isSafeInteger(sort) || sorting.has(Math.abs(sort))) throw new TypeError(tr('Use a unique sort priority for each column.'));
            sorting.set(Math.abs(sort),attrs.field + (sort > 0 ? ':a' : ':d'));
        }
        attrs.name = get('name');
        attrs.hidden = !get('visible');
        for (const key of styles) {
            if (get(key)) attrs[key] = style(key,get(key));
            else delete attrs[key];
        }
        if (attrs.format && attrs.format !== original?.getAttr('format')) {
            const samples = ['D','H','DHZ'].includes(attrs.dtype) ? [new Date(0)]
                : attrs.dtype==='B' ? [true,false] : attrs.dtype==='T' || !attrs.dtype ? ['#ffffff'] : [1,0,-1];
            try {
                for (const sample of samples) cellText(sample,attrs,app.format.bind(app));
            } catch {
                throw new Error(tr('Invalid format for {column}.',{column:attrs.name}));
            }
        }
        if (attrs.footer_format && attrs.footer_format!==original?.getAttr('footer_format')) {
            try {
                for (const value of [1,0,-1]) app.format(value,{dtype:'N',pattern:attrs.footer_format});
            } catch {
                throw new Error(tr('Invalid format for {column}.',{column:attrs.name}));
            }
        }
        if (get('subtotal') || attrs.subtotal) attrs.subtotal = Boolean(get('subtotal'));
        if (!get('locked')) attrs.totalize = !['T','D'].includes(attrs.dtype) && Boolean(get('totalize'));
        if (attrs.calculated === true && attrs.formula !== get('formula')) {
            const formula = get('formula');
            validateExpression({...attrs,formula},fields,data.getItem('windowed'), tr);
            attrs.formula = formula;
        }
        if (attrs.formula && original && attrs.formula === original.getAttr('formula')) {
            for (const other of struct.getItem('view_0.rows_0').getNodes()) {
                const f = other.getAttr('field');
                if (!fields.has(f) && new GridStructure(struct).formulas.definitions.get(attrs.field).references.has(f))
                    throw new Error(tr('{column} requires {field}', {column:attrs.field, field:f}));
            }
        }
        for (const key of Object.keys(attrs)) if (key.startsWith('range_')) delete attrs[key];
        if (get('ranges').length) {
            const rules=new Bag();
            for (const r of get('ranges').getNodes()) rules.setItem(r.label,new Bag(take(r.staticValue,ruleKeys)));
            ranges.setItem(attrs.field,rules);
        }
        cells.setItem(node.label,null,attrs);
    }
    next.setItem('info.ranges',ranges);
    next.setItem('info.columnsets',sets);
    next.setItem('view_0.rows_0',cells);
    const model = new GridStructure(next);
    palette.checkSelection(new Set(model.columns.map(column => column.field)));
    const order = [...sorting.keys()].sort((a,b) => a-b).map(k => sorting.get(k)).join(',');
    declarations.set(next,declarations.get(struct) ?? struct);
    return {next,order,model};
}

// Persist only editable presentation values. Never deserialize Source attributes,
// event handlers, bindings or server expressions from browser storage.
const properties = ['field','subtotal','name','dtype','formula','position','sort',...styles];
const setKeys = ['code','name',...setStyles];

function viewDescriptor(data) {
    return {
        cells:data.getItem('rows').getNodes().map(n=>({...take(n.staticValue,properties),
            ranges:n.staticValue.getItem('ranges').getNodes().map(r=>take(r.staticValue,ruleKeys)),
            visible:n.staticValue.getItem('visible'),totalize:n.staticValue.getItem('totalize')})),
        sets:data.getItem('headers.sets').getNodes().map(n=>take(n.staticValue,setKeys,setPath))
    };
}
function restoreView(data,record, tr) {
    const rows=data.getItem('rows'), sets=new Bag();
    const existing=new Map(rows.getNodes().map(n=>[n.staticValue.getItem('field'),n]));
    for (const [i,item] of record.sets.entries())
        sets.setItem('set_'+i,setDraft(item));
    for (const item of record.cells) {
        const {field,formula,dtype}=item;
        const prior=existing.get(field);
        if (!prior && (!formula || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field) || field in Object.prototype || !formulaTypes.includes(dtype)))
            throw new Error(tr('Missing source column: {field}', {field}));
        const key=prior ? prior.label : 'calc_'+randomId();
        const row=prior ? prior.staticValue : new Bag({key,field,dtype,existing:true,fixed:false,locked:null,unsortable:data.getItem('windowed')});
        for (const k of ['name','position','sort','visible','totalize','subtotal',...styles]) row.setItem(cellPath(k),item[k]);
        if (!row.getItem('fixed')) row.setItem('formula',formula);
        const ranges=new Bag();
        for (const [i,rule] of (item.ranges ?? []).entries())
            ranges.setItem('r_'+i,ruleDraft(rule));
        row.setItem('ranges',ranges);
        if (!prior) rows.setItem(key,row);
    }
    const keep=new Set(record.cells.map(c=>c.field));
    for (const [field,node] of existing) if (!keep.has(field)) rows.popNode(node.label);
    data.setItem('headers.sets',sets);
}

// A grouped alias such as m0 can refer to a different measure after a drop.
export function groupAliases(plan) {
    let d=0,m=0;
    return new Map(plan.map(item=>[['break','join','date','year','month','day'].includes(item.mode)?'d'+d++:'m'+m++,item]));
}
function projectionKeys(state) {
    const keys=new Map(), counts=new Map();
    if (state) for (const [alias,{field,mode,pattern}] of groupAliases(JSON.parse(state.getItem('plan')))) {
        const key=JSON.stringify([field,mode,pattern]);
        const rank=counts.get(key) ?? 0;
        keys.set(alias,key+rank);
        counts.set(key,rank+1);
    }
    return keys;
}

// Start from the incoming declaration. Only editable layout values cross projections.
function reconcile(fresh, prior, oldKeys, keys, formulas, declared, tr) {
    const record=viewDescriptor(fresh);
    const previous=new Map(prior.cells.map(c=>[oldKeys.get(c.field) ?? c.field,c]));
    const retained=new Map(), order=[];
    for (const cell of record.cells) {
        const old=previous.get(keys.get(cell.field) ?? cell.field);
        if (!old || old.dtype!==cell.dtype) continue;
        retained.set(old.field,cell.field);
        order.push(old);
    }
    const fields=new Set(record.cells.map(c=>c.field));
    const compatible=new Set();
    const unchanged=ref=>retained.get(ref)===ref;
    for (const field of formulas.order) {
        const {references,parameters,calculated}=formulas.definitions.get(field);
        if (!calculated || [...references].some(ref=>!parameters.has(ref) && !unchanged(ref))) continue;
        if (!fields.has(field) && !declared.has(field)) {
            const local=previous.get(field);
            record.cells.push(local);
            retained.set(field,field);
            order.push(local);
        }
        compatible.add(field);
    }
    // New columns keep their server slot. A grouped plan owns its own order.
    if (!keys.size) order.sort((a,b)=>a.position-b.position);
    const byField=new Map(record.cells.map(c=>[c.field,c]));
    const kept=new Set(retained.values());
    let index=0;
    record.cells=record.cells.map((cell,i)=>{
        if (!kept.has(cell.field)) return cell;
        const old=order[index++], field=retained.get(old.field), base=byField.get(field);
        // A rule tied to 'value' travels with the cell. Named operands must still identify the same field.
        const ranges=old.ranges.filter(rule=>{
            let valid=true;
            visitFields(parseArithmetic(rule.condition,true),name=>{
                if (name!=='value' && !unchanged(name)) valid=false;
            });
            return valid;
        });
        return {...old,field,ranges,position:i+1,sort:base.sort,
            formula:compatible.has(old.field) ? old.formula : base.formula};
    });
    const sets=new Map(record.sets.map(set=>[set.code,set]));
    for (const set of prior.sets) if (order.some(c=>c.columnset===set.code)) sets.set(set.code,set);
    restoreView(fresh,{cells:record.cells,sets:[...sets.values()]},tr);
    return retained;
}

// Emit only literals and Bag constructors. A label, heading or expression is always quoted.
function pythonStructure(struct) {
    const lines=['from genro_bag import Bag','','structure = Bag()'];
    let serial=0;
    function literal(value) {
        if (value===null) return 'None';
        if (typeof value==='boolean') return value?'True':'False';
        if (typeof value==='string' || Number.isFinite(value)) return JSON.stringify(value);
        if (Array.isArray(value)) return '['+value.map(literal).join(', ')+']';
        if (value instanceof Bag) {
            const name='bag_'+(++serial);
            lines.push(name+' = Bag()');
            populate(name,value);
            return name;
        }
        if (typeof value==='object' && Object.getPrototypeOf(value)===Object.prototype)
            return '{'+Object.entries(value).map(([k,v])=>literal(k)+': '+literal(v)).join(', ')+'}';
        throw new TypeError('Unsupported grid structure value');
    }
    function populate(name,bag) {
        for (const node of bag.getNodes()) {
            const value=literal(node.staticValue), attrs=literal(node.getAttr());
            lines.push(name+'.set_item('+literal(node.label)+', '+value+', _attributes='+attrs+')');
        }
    }
    populate('structure',struct);
    return lines.join('\n')+'\n';
}

function registry(runtime) {
    if (!sessions.has(runtime)) {
        const group = 'configurator_' + randomId(), requests = new Map();
        class Logic {
            copy(node) { return requests.get(node.getAttr('request')).copy(); }
            insert(node) { requests.get(node.getAttr('request')).insert(node.getAttr('field')); }
            addSet(node) { return requests.get(node.getAttr('request')).addSet(); }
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
        const item = data.getItem('rows').getNode(label).staticValue;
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
            control.title = gridText(grid.ownerDocument, 'Edit {column}', {column:item.getItem('name')});
            control.setAttribute('aria-label',control.title);
        } else {
            if (!control) {
                control = grid.ownerDocument.createElement('input');
                control.type = 'checkbox';
                control.className = 'column-check';
                control.tabIndex = -1;
                content.append(control);
            }
            control.checked = item.getItem(field);
            control.disabled = field==='totalize' && item.getItem('totalLocked');
            control.setAttribute('aria-label',gridText(grid.ownerDocument, field==='visible'?'Visible {column}':'Total {column}', {column:item.getItem('name')}));
        }
        return true;
    };
}

function content(dialog, group, id, store, data, tr, footer) {
    const tool = (bar,caption,icon,method) => bar.menuline({caption,icon,request:id,
        labelPosition:'beside',action:group+'.'+method});
    dialog = dialog.div({height:'100%',display:'flex',flex_direction:'column',min_height:0});
    const tabs = dialog.tabContainer({height:'100%',flex:1,min_height:0});
    const columns = tabs.contentPane({title:tr('Columns')}).frameGrid({
        storepath:'.rows',rowMode:'values',height:'100%',selectedLabel:'^.selected',selfDragRows:true});
    columns.grid.setAttr({nodeId:id+'_cells'});
    const bar = columns.toolbar;
    tool(bar,tr('Copy Python'),'copy','copy');
    bar.spacer({flex:1});
    for (const [caption,icon,method] of [[tr('Remove column'),'horizontal-rule','remove'],[tr('Add column'),'new','create']])
        bar.menuline({caption,icon,request:id,labelPosition:'tooltip',action:group+'.'+method});
    const cells = columns.grid.struct();
    cells.column({field:'edit',name:'',title:tr('Edit column'),width:'44px',align:'center'});
    cells.column({field:'name',name:tr('Heading'),width:'165px',edit:true});
    cells.column({field:'formula',name:tr('Formula'),width:'185px',edit:true,editDisabled:'^#ROW.fixed'});
    for (const [field,name,width] of [['visible',tr('Visible'),68],['totalize',tr('Total'),58]])
        cells.column({field,name,width:width+'px',dtype:'B',align:'center',edit_live:true,
            ...(field==='totalize' ? {editDisabled:'^#ROW.totalLocked'} : {})});
    cells.column({field:'width',name:tr('Width'),width:'80px',edit:true});
    cells.column({field:'format',name:tr('Format'),width:'95px',edit:true});
    const choices='^'+id+'.headers.choices';
    cells.column({field:'columnset',name:tr('Column set'),width:'115px',edit:{tag:'filteringSelect',values:choices,validate_select:true}});
    styleCell(cells,'styles_cells',tr('Cell styles'),'190px',textStyles,tr);
    cells.column({field:'field',name:tr('Field'),width:'170px'});
    cells.column({field:'dtype',name:tr('Type'),width:'55px',align:'center'});
    const form = columns.grid.linkedForm({frameCode:id,datapath:'.column',attachTo:dialog,
        store:'memory',identifier:'nodelabel',toolbar:'',dialog_title:tr('Column'),dialog_width:'540px',dialog_height:"^.record.fixed:={}?'292px':'365px'",dialog_movable:true});
    // Reserve double-click for the Grid's inline editor.
    columns.grid.setAttr({connect_ondblclick:null});
    sourceTarget(columns.grid)._internal.columnControl=columnControl(store,data);
    sourceTarget(form.record).parentNode.setAttr({height:'100%'});
    form.record.setAttr({height:'100%'});
    const pages=form.record.tabContainer({height:'100%'});
    const section=title=>pages.contentPane({title}).div({padding:'16px',display:'grid',
        grid_template_columns:'repeat(2,minmax(0,1fr))',gap:'10px 14px',align_items:'end'});
    const general=section(tr('General')), appearance=section(tr('Appearance'));
    const field = (parent,key,lbl,options={})=>parent.textbox({value:'^.'+key,lbl,width:'100%',live:true,...options});
    field(general,'name',tr('Heading'));
    general.filteringSelect({value:'^.columnset',lbl:tr('Column set'),values:choices,validate_select:true,width:'100%'});
    const identity=general.div({grid_column:'1 / -1',display:'flex',gap:'12px',hidden:'^.existing:=!{}',align_items:'center',padding:'4px 0'});
    identity.span('^.field',{mask:tr('Field: {}'),font_family:'monospace',color:'var(--gramlot-text-secondary)'});
    identity.span('^.dtype',{mask:tr('Type: {}'),color:'var(--gramlot-text-secondary)'});
    field(general.div({hidden:'^.existing'}),'field',tr('Field'));
    general.div({hidden:'^.existing'}).filteringSelect({value:'^.dtype',lbl:tr('Type'),values:formulaTypes.join(','),validate_select:true,width:'100%'});
    const expression=general.div({grid_column:'1 / -1',hidden:'^.fixed'});
    field(expression,'formula',tr('Formula'),{nodeId:id+'_expression',placeholder:'a * b'});
    const insert=expression.menu({presentation:'bar'});
    const fields=insert.menuline({caption:tr('Field'),icon:'new',labelPosition:'beside'}).menu();
    for (const node of data.getItem('rows').getNodes()) {
        const name=node.staticValue.getItem('field');
        fields.menuline({caption:name,request:id,field:name,action:group+'.insert'});
    }
    general.div({hidden:'^.unsortable'}).numberTextBox({value:'^.sort',lbl:tr('Sort ± rank'),width:'100%'});
    const flags=general.div({display:'flex',gap:'16px',align_items:'center'});
    flags.checkbox({value:'^.visible',label:tr('Visible')});
    flags.div({hidden:'^.totalLocked'}).checkbox({value:'^.totalize',label:tr('Total')});
    flags.div({hidden:'^.subtotalLocked'}).checkbox({value:'^.subtotal',label:tr('Subtotals')});
    field(appearance,'width',tr('Width'));
    field(appearance,'format',tr('Format'));
    appearance.filteringSelect({value:'^.align',lbl:tr('Alignment'),values:`start:${tr('Start')},center:${tr('Center')},end:${tr('End')}`});
    appearance.filteringSelect({value:'^.white_space',lbl:tr('White space'),values:`normal:${tr('Normal')},nowrap:${tr('No wrap')},pre-wrap:${tr('Preserve spaces and wrap')}`});
    appearance.colorpicker({value:'^.styles_cells.color',lbl:tr('Text color')});
    appearance.colorpicker({value:'^.styles_cells.background',lbl:tr('Background')});
    field(appearance,'max_height',tr('Max height'));
    const advanced=section(tr('Advanced'));
    field(advanced,'title',tr('Title'));
    field(advanced,'footer_value',tr('Footer text'));
    field(advanced,'footer_format',tr('Footer format'));
    // Keep selection metadata outside the ordered collection of rules.
    const ruleForm=pages.contentPane({title:tr('Range')}).div({form:true,nodeId:id+'_rules',datapath:'.ranges',height:'100%'});
    const ranges=ruleForm.frameGrid({datapath:'#'+id+'_form.controller.rangeEditor',storepath:'#'+id+'_rules',rowMode:'values',
        height:'100%',toolbar:'*,delrow,addrow',addrow_defaults:{code:'',condition:'',styles_cells:{color:'',background:''}}});
    for (const [name,icon] of [['delrow','horizontal-rule'],['addrow','new']])
        ranges.toolbar.value.getNode(name).setAttr({icon,labelPosition:'tooltip'});
    const rules=ranges.grid.struct();
    rules.column({field:'code',name:tr('Name'),width:'92px',edit:true});
    rules.column({field:'condition',name:tr('Condition'),width:'220px',edit:true});
    styleCell(rules,'styles_cells',tr('Cell styles'),'166px',textStyles,tr);
    ranges.bottom.div(tr('Example: value < 1000'),{padding:'8px'});
    form.bottom.div('^.controller.error',{role:'alert',padding:'0 16px'});
    const commands=form.bottom.menu({presentation:'bar',padding:'4px 10px',border_top:'1px solid var(--gramlot-border)'});
    commands.spacer({flex:1});
    tool(commands,tr('Save'),'save','commit');
    const headers = tabs.contentPane({title:tr('Column sets')});
    const frame=headers.frameGrid({datapath:'.headers',storepath:'.sets',rowMode:'values',height:'100%',
        toolbar:'*,delrow',delrow_label:tr('Remove column set')});
    frame.toolbar.value.getNode('delrow').setAttr({icon:'horizontal-rule',labelPosition:'tooltip'});
    frame.toolbar.menuline({caption:tr('Add column set'),icon:'new',class:'button--standard',
        request:id,labelPosition:'tooltip',action:group+'.addSet'});
    const sets=frame.grid.struct();
    sets.column({field:'code',name:tr('Code'),width:'110px'});
    sets.column({field:'name',name:tr('Heading'),width:'200px',edit:true});
    styleCell(sets,'styles_columnset',tr('Styles'),'240px',headerStyles,tr);
    styleCell(sets,'styles_cells',tr('Cell styles'),'240px',cellStyles,tr);
    if (footer===false) dialog.div(tr('Totals are calculated in Data. Enable the grid footer to display them.'));
    dialog.div('^.error',{role:'alert',style:'min-height:1.5em;color:var(--gramlot-danger,#bc3434)'});
}

// The adapter owns the result schema. Restore only presentation properties
// after the new grouping plan and its corresponding structure have arrived.
function loadGroupedView(app, context, path, palette, saved, id, revision, tr) {
    const source=context.sourceNode;
    const {plan,tree,counter,layout}=saved;
    const previous=app.data.getItem(path);
    const stop=()=>{
        clearTimeout(timeout);
        app.data.unsubscribe(id,{any:true});
    };
    const timeout=setTimeout(()=>{
        stop();
        app.toast(tr('Grouped view did not finish loading.'));
    },30000);
    function refresh() {
        const state=source.getRelativeData('.state');
        if (!state || state.getItem('revision')===revision || app.data.getItem(path)===previous) return;
        stop();
        if (state.getItem('tree')!==tree || state.getItem('counter')!==counter ||
            JSON.stringify(JSON.parse(state.getItem('plan')))!==JSON.stringify(JSON.parse(plan))) {
            app.toast(tr('The grouping changed. Reopen the view menu.'));
            return;
        }
        const structure=app.data.getItem(path);
        setTimeout(()=>{
            if (app.data.getItem(path)!==structure) return;
            try {
                const data=draft(structure,new GridStructure(structure),source._internal.gridCollectionView,context);
                restoreView(data,layout, tr);
                app.data.setItem(path,configured(structure,data,palette, tr, app).next);
            } catch (error) {
                app.toast(error.message);
            }
        },0);
    }
    app.data.subscribe(id,{any:refresh});
    app.publish({topic:'selection_branch',server:true},{tree,counter,plan,revision});
}

/** A transient Source subtree. The active structure is replaced only after validation. */
export async function openConfigurator(runtime, context, palette, action='edit', quick=null) {
    const source=context.sourceNode, path=context.attrDatapath('structpath');
    const model = palette.structure;
    if (!model) return;
    const view = source._internal.gridCollectionView;
    function sort(order) {
        if (model.columns.some(c=>c.hierarchical)) return;
        if (!source.getAttr('windowInfo')) {
            if (order!==view.sortedBy) view.sort(order);
            return;
        }
        const info=context.getStaticData(context.attrDatapath('windowInfo'));
        if (info && source.getAttr('sortRequest') && order!==info.getItem('sortedBy'))
            context.writeParameter('sortRequest',order);
    }
    const app = runtime.gramlot, {group,requests} = registry(runtime);
    const tr = (key, values) => gridText(app.src.renderer.destination.ownerDocument, key, values);
    const id = 'columns_'+randomId();
    let struct = app.data.getItem(path);
    if (quick) {
        const data=draft(struct,model,view,context);
        const set=quick.code!==undefined;
        const row=data.getItem(set?'headers.sets':'rows').getNodes().find(n=>set?
            n.staticValue.getItem('code')===quick.code:n.staticValue.getItem('field')===quick.field).staticValue;
        const fields=[{name:'name',lbl:tr('Heading')}];
        if (!set) fields.push({name:'width',lbl:tr('Width')},{name:'format',lbl:tr('Format')});
        fields.push({name:'color',lbl:tr('Text color')},{name:'background',lbl:tr('Background')});
        const pathFor=set?setPath:cellPath;
        const answer=await runtime.askDialog.show(runtime.bindingFor(source),
            {title:set?tr('Column set'):tr('Edit column'),fields},take(row,fields.map(f=>f.name),pathFor));
        if (!answer) return;
        if (app.data.getItem(path)!==struct) throw new Error(tr('Grid changed. Reopen the view menu.'));
        for (const {name} of fields) row.setItem(pathFor(name),answer[name]);
        try { app.data.setItem(path,configured(struct,data,palette,tr,app).next); }
        catch(error) { app.toast(error.message); }
        return;
    }
    if (action !== 'edit') {
        const browser=app.src.renderer.destination.ownerDocument.defaultView;
        const method=source.getAttr('viewStore');
        const grid=source.getAttr('id') || source.fullpath;
        const key='gramlot.grid.views.'+JSON.stringify([browser.location.pathname,grid]);
        const call=(action,params={})=>app.rpc.call('data',method,{grid,action,...params});
        const current=()=>app.data.getItem(path)===struct && palette.structure===model;
        const saving=action==='save', initial=action==='initial';
        // Never consult browser storage for a page with an authenticated service.
        const views=method==null ? new Map(JSON.parse(browser.localStorage.getItem(key) || '[]')) : null;
        const entries=views ? [...views.keys()].map(name=>({name})) : JSON.parse(await call('list'));
        if (!current()) return;
        const valid=name=>typeof name==='string' && name.trim() && !/[:,\r\n]/.test(name);
        if (!entries.every(item=>valid(item.name))) throw new Error(tr('Enter a view name without commas or colons.'));
        let name;
        if (initial) {
            name=entries.find(item=>item.default)?.name;
            if (!name) return;
        }
        const active=source.getRelativeData('._fieldsTree.viewName');
        if (!initial) {
            if (!saving && !entries.length) throw new Error(tr('No saved views for this grid.'));
            const field={name:'view',lbl:tr('View name')};
            if (!saving) Object.assign(field,{tag:'select',values:entries.map(item=>
                item.name+':'+(item.favorite?'★ ':'')+item.name+(item.default?' · '+tr('Default view'):'')).join(',')});
            const fields=[field];
            if (!views && action==='load') fields.push({name:'operation',tag:'select',lbl:tr('Action'),
                values:'load:'+tr('Load view')+',favorite:'+tr('Favorite')+' ±,default:'+tr('Default view')+' ±'});
            const title={load:tr('Load view'),save:tr('Save view'),delete:tr('Delete view')}[action];
            const answer=await runtime.askDialog.show(runtime.bindingFor(source),{title,fields},
                {view:entries.some(item=>item.name===active)?active:saving?'':entries[0].name,operation:'load'});
            if (!answer) return;
            name=answer.view?.trim();
            if (!valid(name)) throw new Error(tr('Enter a view name without commas or colons.'));
            if (!current()) throw new Error(tr('Grid changed. Reopen the view menu.'));
            if (!views && action==='load' && ['favorite','default'].includes(answer.operation)) {
                const item=entries.find(entry=>entry.name===name);
                await call(answer.operation,{name,enabled:!item[answer.operation]});
                return;
            }
        }
        const report=source.getAttr('onDrop')==='gridFields.group' && source.getRelativeData('.state');
        if (saving || action==='delete') {
            let record;
            if (saving) {
                record=viewDescriptor(draft(struct,model,view,context));
                if (report) {
                    const {tree,counter,plan}=report.asDict();
                    record={tree,counter,plan,layout:record};
                }
            }
            if (views) {
                if (saving) views.set(name,record);
                else views.delete(name);
                browser.localStorage.setItem(key,JSON.stringify([...views]));
            } else {
                await call(action,{name,...(saving?{layout:JSON.stringify(record)}:{})});
                if (!current()) return;
            }
        } else {
            const record=views ? views.get(name) : JSON.parse(await call('load',{name}));
            if (!current()) return;
            if (report) {
                loadGroupedView(app,context,path,palette,record,id,report.getItem('revision'), tr);
            } else {
                const base=declarations.get(struct) ?? struct;
                const data=draft(base,model,view,context);
                restoreView(data,record,tr);
                const {next,order}=configured(base,data,palette,tr,app);
                sort(order);
                app.data.setItem(path,next);
            }
        }
        if (action!=='delete' || active===name)
            source.setRelativeData('._fieldsTree.viewName',action==='delete'?tr('Base view'):name);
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
    const data = draft(struct,model,view,context);
    const store = () => runtime.nodeIds.get(id+'_form')._internal.formStore;
    const columnView = () => runtime.nodeIds.get(id+'_cells')._internal.gridCollectionView;
    let unsubscribe = () => {}, pending=false, current=struct, last=JSON.stringify(viewDescriptor(data));
    // A header gesture already owns the layout. Never echo it back as a new struct.
    let reflecting=false;
    function reflect(update) {
        reflecting=true;
        try { update(); }
        finally { reflecting=false; }
    }
    function previewWidth(field,width) {
        const node=data.getItem('rows').getNodes().find(n=>n.staticValue.getItem('field')===field);
        if (!node) return;
        const value=width ?? current.getNode('view_0.rows_0.'+node.label)?.getAttr('width') ?? null;
        if (node.staticValue.getItem('width')!==value) reflect(()=>node.staticValue.setItem('width',value));
    }
    const groupState=()=>source.getAttr('onDrop')==='gridFields.group' ? source.getRelativeData('.state') : null;
    let revision=groupState()?.getItem('revision'), keys=projectionKeys(groupState());
    let waiting=false;
    function stopWaiting() {
        if (waiting) app.data.unsubscribe(id,{any:true});
        waiting=false;
    }
    function onPlan() {
        if (groupState()?.getItem('revision')===revision) return;
        stopWaiting();
        syncLayout();
    }
    function replaceProjection(incoming) {
        const selected=data.getItem('selected');
        const field=selected && data.getItem('rows').getNode(selected)?.staticValue.getItem('field');
        const nextKeys=projectionKeys(groupState());
        let fresh=draft(incoming,palette.structure,view,context), next=incoming, target=field;
        if (!declarations.has(incoming)) {
            const declared=new Set((declarations.get(struct) ?? struct).getItem('view_0.rows_0').getNodes().map(n=>n.getAttr('field')));
            const prior=new GridStructure(current);
            const layout=viewDescriptor(draft(current,prior,view,context));
            const retained=reconcile(fresh,layout,keys,nextKeys,prior.formulas,declared,tr);
            target=retained.get(field);
            const validated=configured(incoming,fresh,palette,tr,app);
            next=validated.next;
            fresh=draft(next,validated.model,view,context);
        }
        struct=incoming;
        current=next;
        keys=nextKeys;
        revision=groupState()?.getItem('revision');
        reflect(()=>{
            if (store().getCurrentPkey()!=null) store().doDismiss();
            data.setItem('rows',fresh.getItem('rows').deepcopy());
            data.setItem('headers.sets',fresh.getItem('headers.sets').deepcopy());
            syncSets();
            const selectedRow=data.getItem('rows').getNodes().find(n=>n.staticValue.getItem('field')===target);
            app.dom.getDomNode(runtime.nodeIds.get(id+'_cells')).selectRow(selectedRow?.label ?? null);
            data.setItem('error','');
            last=JSON.stringify(viewDescriptor(data));
        });
        if (next!==incoming) app.data.setItem(path,next);
    }
    function syncLayout() {
        const incoming=app.data.getItem(path);
        if (!palette.structure || !incoming) return;
        if (incoming!==current) {
            queueMicrotask(()=>{
                if (!requests.has(id) || !palette.structure || incoming===current || app.data.getItem(path)!==incoming) return;
                // The structure and group plan travel through separate Data binders.
                if (!declarations.has(incoming) && groupState() && groupState().getItem('revision')===revision) {
                    if (!waiting) app.data.subscribe(id,{any:onPlan});
                    waiting=true;
                    return;
                }
                stopWaiting();
                try { replaceProjection(incoming); }
                catch(error) { data.setItem('error',error.message); }
            });
            return;
        }
        const cells=current.getItem('view_0.rows_0').getNodes();
        const rows=columnView().getRows(false);
        if (cells.length!==rows.length) return;
        const byLabel=new Map(rows.map(n=>[n.label,n.staticValue]));
        if (cells.some(c=>!byLabel.has(c.label))) return;
        reflect(()=>{
            let moved=false;
            cells.forEach((cell,i)=>{
                const row=byLabel.get(cell.label), width=cell.getAttr('width') ?? null;
                if (row.getItem('width')!==width) row.setItem('width',width);
                const visible=!cell.getAttr('hidden');
                if (row.getItem('visible')!==visible) row.setItem('visible',visible);
                if (row.getItem('position')!==i+1) row.setItem('position',i+1);
                if (rows[i].label!==cell.label) moved=true;
            });
            if (moved) columnView().sort('position:a');
            last=JSON.stringify(viewDescriptor(data));
        });
    }
    function syncSets() {
        const codes=data.getItem('headers.sets').getNodes().map(n=>n.staticValue.getItem('code'));
        const choices=codes.join(',');
        if (choices===data.getItem('headers.choices')) return;
        data.setItem('headers.choices',choices);
        for (const node of data.getItem('rows').getNodes()) {
            const row=node.staticValue, code=row.getItem('columnset');
            if (code && !codes.includes(code)) row.setItem('columnset',null);
        }
    }
    async function copy() {
        try {
            if (app.data.getItem(path)!==current) throw new Error(tr('Columns changed. Reopen the configurator.'));
            const {next}=configured(struct,data,palette,tr,app);
            await app.src.renderer.destination.ownerDocument.defaultView.navigator.clipboard.writeText(pythonStructure(next));
            data.setItem('error','');
        } catch(error) { data.setItem('error',error.message); }
    }
    function insert(name) {
        const control=app.dom.getDomNode(runtime.nodeIds.get(id+'_expression')).control;
        const row=store().session.data, text=row.getItem('formula') ?? '';
        const start=control.selectionStart, end=control.selectionEnd;
        row.setItem('formula',text.slice(0,start)+name+text.slice(end));
        control.focus();
        control.setSelectionRange(start+name.length,start+name.length);
    }
    async function addSet() {
        const answer=await runtime.askDialog.show(runtime.bindingFor(source),{title:tr('New column set'),
            fields:[{name:'code',lbl:tr('Code')},{name:'name',lbl:tr('Heading')}]},{code:'',name:''});
        if (!answer || !requests.has(id)) return;
        const code=answer.code?.trim() ?? '', sets=data.getItem('headers.sets');
        if (!/^[a-zA-Z][\w-]*$/.test(code) || sets.getNodes().some(n=>n.staticValue.getItem('code')===code)) {
            data.setItem('error',tr('Use a unique column set code.'));
            return;
        }
        sets.setItem(code,setDraft({code,name:answer.name?.trim() || code}));
    }
    function refresh() {
        if (reflecting || pending) return;
        pending=true;
        queueMicrotask(()=>{
            pending=false;
            if (!requests.has(id)) return;
            if (!data.getItem('open')) return close();
            try {
                syncSets();
                columnView().getRows(false).forEach((n,i)=>{
                    if (n.staticValue.getItem('position')!==i+1) n.staticValue.setItem('position',i+1);
                });
                const signature=JSON.stringify(viewDescriptor(data));
                if (signature===last) return;
                last=signature;
                if (app.data.getItem(path)!==current) throw new Error(tr('Columns changed. Reopen the configurator.'));
                const {next,order}=configured(struct,data,palette, tr, app);
                sort(order);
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
        for (const [key,value] of Object.entries({dtype:'N',width:'130px',color:'',background:'',sort:0,visible:true,totalize:false,subtotal:false,subtotalLocked:true,
            position:data.getItem('rows').length+1,fixed:false,unsortable:data.getItem('windowed')})) row.setItem(cellPath(key),value);
    }
    async function commit() {
        const form=store(), row=form.session.data, key=form.getCurrentPkey();
        try {
            const check=data.deepcopy(), rows=check.getItem('rows');
            if (key===NEWRECORD) {
                const field=row.getItem('field');
                if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field || '') || field in Object.prototype ||
                    rows.getNodes().some(n=>n.staticValue.getItem('field')===field)) throw new Error(tr('Enter a unique field name.'));
                if (!formulaTypes.includes(row.getItem('dtype'))) throw new Error(tr('Type')+' · '+formulaTypes.join(', '));
                row.setItem('totalLocked',['T','D'].includes(row.getItem('dtype')));
                row.setItem('subtotalLocked',data.getItem('windowed') || ['L','N','R'].includes(row.getItem('dtype')));
                row.setItem('existing',true);
            }
            if (!row.getItem('fixed') && !row.getItem('formula')?.trim()) throw new Error(tr('Enter a formula.'));
            rows.setItem(key===NEWRECORD?'calc_'+randomId():key,row.deepcopy());
            configured(struct,check,palette, tr, app);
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
        if (!key || !rows.getNode(key)) {data.setItem('error',tr('Select a column first.'));return;}
        try {
            const report=groupState();
            if (report && !key.startsWith('calc_')) {
                if (app.data.getItem(path)!==current) throw new Error(tr('Columns changed. Reopen the configurator.'));
                if (key==='path') throw new Error(tr('Switch to Flat to remove a grouping level.'));
                const {tree,counter,revision,plan}=report.asDict();
                const aliases=groupAliases(JSON.parse(plan));
                aliases.delete(key);
                const next=[...aliases.values()];
                const first=next.find(item=>['break','join','date','year','month','day'].includes(item.mode));
                if (!first || first.mode==='join' || first.noBreak) throw new Error(tr('Keep a grouping level.'));
                app.publish({topic:'selection_branch',server:true},
                    {plan:JSON.stringify(next),tree,counter:counter && key!=='nrows',revision});
                return;
            }
            const copy=data.deepcopy();
            copy.getItem('rows').popNode(key);
            configured(struct,copy,palette, tr, app);
            rows.popNode(key);
            data.setItem('selected',null);
        } catch(error) {data.setItem('error',error.message);}
    }
    syncSets();
    requests.set(id,{copy,insert,close,create,remove,commit,addSet});
    try {
        data.setItem('open',true);
        app.data.setItem(id,data);
        const builder = app.src.createPageBuilder();
        const dialog = builder.root.floatingPane({nodeId:id,datapath:id,class:'gramlot-grid-configurator',
            title:tr('Grid configurator'),open:'^.open',movable:true,resizable:true,
            collapsible:false,width:'min(900px,94vw)',height:'min(440px,70vh)'});
        dialog.frame.center.setAttr({padding:'4px 8px 8px',overflow:'auto'});
        content(dialog.frame.center,group,id,store,data,tr,app.dom.getDomNode(source).parameters.footer);
        app.src.source.setItem(id,app.src.prepareSource(builder.source));
        const off=columnView().subscribe(refresh);
        data.subscribe(id,{any:refresh});
        const offLayout=palette.subscribe(syncLayout), offWidth=palette.subscribeWidth(previewWidth);
        unsubscribe=()=>{stopWaiting();offLayout();offWidth();off();data.unsubscribe(id,{any:true});};
    } catch (error) {
        close();
        throw error;
    }
}
