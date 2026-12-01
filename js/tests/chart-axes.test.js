import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag} from '@genrojs/bag';
import charts from '../src/components/charts.js';
import {BagCollectionStore} from '../src/stores/bag-collection-store.js';
import {BagCollectionView} from '../src/stores/bag-collection-view.js';
import {ChartRenderer,chartContext} from '../src/components/chart-renderer.js';
import {EChartsAdapter} from '../src/components/chart-engines/echarts.js';
import {PlotlyAdapter} from '../src/components/chart-engines/plotly.js';
import {VegaAdapter} from '../src/components/chart-engines/vega.js';
import {UPlotAdapter} from '../src/components/chart-engines/uplot.js';
import {optionsAddress} from './helpers/chart-options.js';

await EChartsAdapter.load('bar',new JSDOM('').window.document);

const seriesOptions=new Bag({amount:new Bag({axis:'left',color:'#5470c6'})});

function rowsView() {
    const data=new Bag(),rows=new Bag();data.setItem('rows',rows);data.setBackref();
    for(const [i,amount] of [15,24,9].entries())rows.setItem(`r${i}`,null,{x:i+1,name:`N${i}`,amount});
    const view=new BagCollectionView(new BagCollectionStore(data,'rows','attributes'));view.connect();
    return view;
}

test('chartView declares axes: boolean, default true, read binding; the chart type elements inherit it',()=>{
    const elements=charts.toDocument().elements;
    for(const name of ['chartView','chartLine','chartBar']) {
        const axes=elements[name].attributes.parameters.find(parameter=>parameter.name==='axes');
        assert.ok(axes,name);
        assert.equal(axes.has_default,true,name);
        assert.equal(axes.default,true,name);
    }
    const spec=charts.components.find(component=>component.name==='chartView').parameters.axes;
    assert.deepEqual(spec,{dtype:'B',default:true,binding:'read'});
});

test('chartContext: the axes show unless the structure sets axes false',()=>{
    const view=rowsView();
    try {
        const structure=new Bag({chartType:'line',captionField:'x',valueFields:'amount'});
        assert.equal(chartContext(view,structure,seriesOptions).axes,true);
        structure.setItem('axes',true);
        assert.equal(chartContext(view,structure,seriesOptions).axes,true);
        structure.setItem('axes',false);
        assert.equal(chartContext(view,structure,seriesOptions).axes,false);
    } finally {view.disconnect();}
});

test('uPlot: the figure carries axes, so a change draws the plot again',()=>{
    const view=rowsView();
    try {
        const context=chartContext(view,new Bag({chartType:'line',captionField:'x',valueFields:'amount',axes:false}),seriesOptions);
        assert.equal(new UPlotAdapter(null).validate(context).axes,false);
    } finally {view.disconnect();}
});

test('Plotly: axes false hides every axis and removes the margins, less the space of a legend',()=>{
    const view=rowsView(),adapter=new PlotlyAdapter(null);
    try {
        const context=chartContext(view,new Bag({chartType:'bar',captionField:'name',valueFields:'amount'}),seriesOptions);
        assert.notEqual(adapter.render_bar(context).layout.xaxis.visible,false);
        context.axes=false;
        for(const type of ['bar','line','horizontalBar']) {
            const {layout}=adapter[`render_${type}`](context);
            for(const key of ['xaxis','yaxis'])assert.equal(layout[key].visible,false,`${type} ${key}`);
            assert.ok(layout.xaxis2?.visible===false || layout.yaxis2?.visible===false,type);
            assert.deepEqual(layout.margin,{l:0,r:0,t:0,b:75},type);
        }
        context.legend=false;
        assert.deepEqual(adapter.render_bar(context).layout.margin,{l:0,r:0,t:0,b:0});
    } finally {view.disconnect();}
});

test('Vega: axes false removes the axes and the padding',()=>{
    const view=rowsView(),adapter=new VegaAdapter(null);
    try {
        const context=chartContext(view,new Bag({chartType:'bar',captionField:'name',valueFields:'amount'}),seriesOptions);
        const shown=adapter.render_bar(context);
        assert.equal(shown.axes.length,2);
        assert.equal(shown.padding,12);
        context.axes=false;
        for(const type of ['bar','line']) {
            const spec=adapter[`render_${type}`](context);
            assert.deepEqual(spec.axes,[],type);
            assert.equal(spec.padding,0,type);
        }
    } finally {view.disconnect();}
});

test('ECharts: axes false draws no axis names, tick labels or split lines',()=>{
    const view=rowsView();
    const draw=structure=>{
        const chart=new ChartRenderer(null,view,{renderer:'svg',ssr:true,width:640,height:320});
        try { chart.update(structure,optionsAddress(seriesOptions)); return chart.svg(); }
        finally { chart.dispose(); }
    };
    try {
        const structure=new Bag({chartType:'bar',captionField:'name',valueFields:'amount',legend:false});
        const shown=draw(structure);
        assert.match(shown,/>N1</);
        assert.match(shown,/>amount</);
        assert.match(shown,/stroke="#e5e7eb"/);
        structure.setItem('axes',false);
        const hidden=draw(structure);
        assert.doesNotMatch(hidden,/>N1</);
        assert.doesNotMatch(hidden,/>amount</);
        assert.doesNotMatch(hidden,/stroke="#e5e7eb"/);
        assert.doesNotMatch(hidden,/>20</);
        // The bars stay: the drawing keeps one path per row.
        const bars=svg=>svg.match(/<path d="M[^"]*" fill="#5470c6"/g)?.length ?? 0;
        assert.equal(bars(hidden),3);
        // A visible legend stays below the bars: the grid keeps its bottom space.
        structure.setItem('legend',true);
        const legend=draw(structure);
        assert.equal(legend.match(/>amount</g)?.length,1);
        const legendY=Number(legend.match(/translate\([\d.]+ ([\d.]+)\)" fill="[^"]*">amount</)[1]);
        const barBottoms=[...legend.matchAll(/<path d="M[\d.]+ ([\d.]+)l[^"]*" fill="#5470c6"/g)].map(match=>Number(match[1]));
        assert.equal(barBottoms.length,3);
        for(const bottom of barBottoms)assert.ok(bottom<legendY,`${bottom} < ${legendY}`);
    } finally {view.disconnect();}
});
