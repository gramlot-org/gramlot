import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import * as echarts from 'echarts/dist/echarts.js';
import {EChartsAdapter} from '../src/components/chart-engines/echarts.js';
import {chartCapabilities,requireChartCapability} from '../src/components/chart-engines/index.js';
import {chartContext} from '../src/components/chart-renderer.js';
import {chartTypes} from '../src/components/chart-types/index.js';
import {chartPalette} from '../src/components/chart-domains.js';
import {hierarchyShade} from '../src/components/chart-type-data.js';
import {ChartTimeView} from '../src/components/chart-time.js';

const IDS=['treemap','sunburst'];
const view=(bag,rowMode='attributes')=>({rowMode,getRows:()=>bag.getNodes(),value:(node,key)=>node.getAttr(key)});
const leaf=(name,amount)=>[name.toLowerCase(),null,{name,amount}];
const branch=(name,children,extra={})=>{
    const bag=new Bag();
    for(const [label,value,attrs] of children)bag.setItem(label,value,attrs);
    return [name.toLowerCase(),bag,{name,...extra}];
};
const tree=(...items)=>{const bag=new Bag();for(const [label,value,attrs] of items)bag.setItem(label,value,attrs);return bag;};
const seriesOptions=new Bag({amount:new Bag({caption:'Amount',axis:'left',color:'#336699'})});
const context=(bag,rowMode)=>({view:view(bag,rowMode),category:'name',fields:['amount'],settings:[{axis:'left',color:'#336699'}],structure:new Bag({}),seriesOptions});
const build=(type,ctx)=>EChartsAdapter.prototype[`render_${type}`](ctx);
function draw(option) {
    const chart=echarts.init(null,null,{renderer:'svg',ssr:true,width:640,height:400});
    try {chart.setOption(option,{notMerge:true});return chart.renderToSVGString();}
    finally {chart.dispose();}
}
const sample=()=>tree(
    branch('Eng',[branch('Platform',[leaf('Cloud',10),leaf('Tools',5)]),leaf('Hiring',3)]),
    branch('Sales',[leaf('Travel',7)]));

test('treemap and sunburst are ECharts-only, retained for other engines as unsupported',()=>{
    for(const id of IDS) {
        assert.ok(chartTypes.some(type=>type.id===id));
        assert.ok(chartCapabilities(EChartsAdapter).includes(id));
        for(const engine of ['plotly','vega','uplot'])assert.throws(()=>requireChartCapability(engine,id),/does not support/);
    }
});

test('both types read a nested Bag; a parent is the sum of its children, children take shades of the branch colour',()=>{
    for(const id of IDS) {
        const option=build(id,context(sample()));
        const [eng,sales]=option.series[0].data;
        assert.equal(option.series[0].type,id);
        assert.deepEqual([eng.name,eng.value,sales.name,sales.value],['Eng',18,'Sales',7]);
        assert.deepEqual(eng.children.map(item=>[item.name,item.value]),[['Platform',15],['Hiring',3]]);
        assert.deepEqual(eng.children[0].children.map(item=>[item.name,item.value]),[['Cloud',10],['Tools',5]]);
        const platform=hierarchyShade(chartPalette[0],0,2);
        assert.deepEqual([eng.itemStyle.color,sales.itemStyle.color],[chartPalette[0],chartPalette[1]]);
        assert.deepEqual(eng.children.map(item=>item.itemStyle.color),[platform,hierarchyShade(chartPalette[0],1,2)]);
        assert.deepEqual(eng.children[0].children.map(item=>item.itemStyle.color),[hierarchyShade(platform,0,2),hierarchyShade(platform,1,2)]);
        assert.equal(sales.children[0].itemStyle.color,hierarchyShade(chartPalette[1],0,1));
        assert.match(draw(option),/<svg/);
    }
});

// Issue #130: siblings differ, a branch keeps one hue, a color attribute sets the base of a subtree.
test('a shade mixes the colour with white, more for each next sibling',()=>{
    assert.equal(hierarchyShade('#000000',0,1),'#4d4d4d');
    assert.equal(hierarchyShade('#5470c6',0,2),'#768dd1');
    assert.equal(hierarchyShade('#5470c6',1,2),'#98a9dd');
    assert.equal(hierarchyShade('#ffffff',3,4),'#ffffff');
});

test('a color attribute sets the colour of a node and the base of the shades of its descendants',()=>{
    const bag=tree(
        branch('Eng',[branch('Platform',[leaf('Cloud',10),leaf('Tools',5)],{color:'#336699'}),leaf('Hiring',3)]),
        branch('Sales',[leaf('Travel',7)],{color:'#c00'}));
    for(const id of IDS) {
        const [eng,sales]=build(id,context(bag)).series[0].data;
        assert.equal(eng.itemStyle.color,chartPalette[0]);
        assert.equal(eng.children[0].itemStyle.color,'#336699');
        assert.deepEqual(eng.children[0].children.map(item=>item.itemStyle.color),[hierarchyShade('#336699',0,2),hierarchyShade('#336699',1,2)]);
        assert.equal(eng.children[1].itemStyle.color,hierarchyShade(chartPalette[0],1,2));
        assert.equal(sales.itemStyle.color,'#cc0000');
        assert.equal(sales.children[0].itemStyle.color,hierarchyShade('#cc0000',0,1));
    }
});

test('a color that is not #rgb or #rrggbb, and a caption or measure named color, are errors',()=>{
    for(const id of IDS) {
        assert.throws(()=>build(id,context(tree(branch('Eng',[leaf('Cloud',1)],{color:'red'})))),/Node Eng has color red: write it as #rgb or #rrggbb/);
        assert.throws(()=>build(id,{...context(sample()),category:'color'}),/reserves the attribute color/);
        assert.throws(()=>build(id,{...context(sample()),fields:['color']}),/reserves the attribute color/);
    }
});

test('a leaf at the top level is a node without children',()=>{
    const option=build('treemap',context(tree(leaf('Solo',4))));
    assert.deepEqual(option.series[0].data.map(item=>[item.name,item.value,item.children]),[['Solo',4,undefined]]);
});

test('a null leaf is skipped and a parent whose leaves are all skipped is skipped',()=>{
    const bag=tree(branch('Eng',[leaf('Cloud',10),leaf('Idle',null)]),branch('Empty',[leaf('A',null),leaf('B',undefined)]),branch('Void',[]));
    for(const id of IDS) {
        const data=build(id,context(bag)).series[0].data;
        assert.deepEqual(data.map(item=>item.name),['Eng']);
        assert.deepEqual(data[0].children.map(item=>item.name),['Cloud']);
        assert.equal(data[0].value,10);
    }
});

test('a negative leaf and a parent carrying the measure are errors naming the node',()=>{
    for(const id of IDS) {
        assert.throws(()=>build(id,context(tree(branch('Eng',[leaf('Cloud',-1)])))),/Node Cloud has a negative amount: areas cannot be negative/);
        assert.throws(()=>build(id,context(tree(branch('Eng',[branch('Platform',[leaf('Cloud',1)],{amount:9})])))),/Node Platform has children and carries amount/);
        assert.throws(()=>build(id,context(tree(branch('Eng',[leaf('Cloud','x')])))),/finite numeric values/);
    }
});

test("rowMode='values' and a wrong measure count are errors",()=>{
    for(const id of IDS) {
        assert.throws(()=>build(id,context(sample(),'values')),/needs rowMode='attributes'/);
        const config=new Bag({chartType:id,captionField:'name',valueFields:'amount,other'});
        assert.throws(()=>chartContext(view(sample()),config,seriesOptions),/takes one measure; received 2/);
        config.setItem('valueFields',null);
        assert.throws(()=>chartContext(view(sample()),config,seriesOptions),/needs one measure; received 0/);
    }
});

test('ChartTimeView passes the rowMode of the collection view through',()=>{
    assert.equal(new ChartTimeView(view(sample())).rowMode,'attributes');
});

test('the builder reads the nested Bag again at every call, so a change at any depth is seen',()=>{
    const bag=sample();
    const cloud=bag.getNode('eng').staticValue.getNode('platform').staticValue.getNode('cloud');
    const before=build('treemap',context(bag)).series[0].data[0].value;
    cloud.setAttr({amount:100});
    assert.equal(build('treemap',context(bag)).series[0].data[0].value,before+90);
});

test('chartContext rejects a second measure for both types',()=>{
    const fields=['amount','b'];
    const options=new Bag(Object.fromEntries(fields.map(field=>[field,new Bag({axis:'left',color:'#336699'})])));
    for(const id of IDS) {
        const config=new Bag({chartType:id,captionField:'name',valueFields:fields.join(',')});
        assert.throws(()=>chartContext(view(new Bag()),config,options),{name:'ChartSyntaxError',message:/takes one measure; received 2/});
        config.setItem('valueFields','amount');
        assert.deepEqual(chartContext(view(new Bag()),config,options).fields,['amount']);
    }
});

// Issue #143: the sunburst label has a level default and takes the `label` Bag of seriesOptions.
test('sunburst labels are level labels on wide sectors, truncated, by default',()=>{
    const option=build('sunburst',context(sample()));
    assert.deepEqual(option.series[0].label,{rotate:0,minAngle:24,overflow:'truncate',width:96});
    assert.equal(option.tooltip.formatter,'{b}: {c}');
});

test('sunburst seriesOptions label is merged over the default label',()=>{
    const options=new Bag({amount:new Bag({caption:'Amount',axis:'left',color:'#336699',
        label:new Bag({rotate:'radial',width:160})})});
    const option=build('sunburst',{...context(sample()),seriesOptions:options});
    assert.deepEqual(option.series[0].label,{rotate:'radial',minAngle:24,overflow:'truncate',width:160});
    assert.ok(draw(option).includes('<svg'));
});

test('sunburst seriesOptions label that is not a Bag is an error',()=>{
    const options=new Bag({amount:new Bag({caption:'Amount',axis:'left',color:'#336699',label:'radial'})});
    assert.throws(()=>build('sunburst',{...context(sample()),seriesOptions:options}),/seriesOptions\.amount\.label requires a Bag/);
});

test('a sunburst follows the chart background and preserves data colors',()=>{
    const ctx=context(sample());
    const before=build('sunburst',ctx);
    const dark=build('sunburst',{...ctx,theme:{background:'#142032'}});
    assert.equal(dark.backgroundColor,'#142032');
    assert.equal(dark.series[0].itemStyle.borderColor,'#142032');
    assert.deepEqual(dark.series[0].data,before.series[0].data);
});

test('hierarchy ink follows each actual fill and preserves explicit label color',()=>{
    const rows=tree(branch('Night',[leaf('First',1)],{color:'#101010'}),
        branch('Day',[leaf('Second',1)],{color:'#fefefe'}));
    for(const id of IDS) {
        const data=build(id,context(rows)).series[0].data;
        assert.deepEqual(data.map(node=>node.label.color),['#ffffff','#000000']);
        assert.deepEqual(data.map(node=>node.children[0].label.color),['#ffffff','#000000']);
    }
    const options=new Bag({amount:new Bag({label:new Bag({color:'#123456'})})});
    const series=build('sunburst',{...context(rows),seriesOptions:options}).series[0];
    assert.equal(series.data[0].label.color,'#123456');
    assert.equal(series.data[1].children[0].label.color,'#123456');
});
