import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {View,parse} from 'vega';
import {EChartsAdapter} from '../src/components/chart-engines/echarts.js';
import {PlotlyAdapter} from '../src/components/chart-engines/plotly.js';
import {UPlotAdapter} from '../src/components/chart-engines/uplot.js';
import {VegaAdapter} from '../src/components/chart-engines/vega.js';
import {CHART_THEME} from '../src/components/chart-theme.js';

// Issue #133: a series takes the caption of its seriesOptions; the field stays the id.
const rows=[{x:1,cost:5,profit:9},{x:2,cost:8,profit:2}];
const seriesOptions=()=>new Bag({cost:new Bag({caption:'Total cost',axis:'left',color:'#123456'}),
    profit:new Bag({caption:'Profit',axis:'right',color:'#654321'})});
function context(fields=['cost','profit'],options=seriesOptions()) {
    return {view:{getRows:()=>rows,value:(row,key)=>row[key]},category:'x',fields,
        settings:fields.map(field=>({axis:options.getItem(field).getItem('axis'),color:options.getItem(field).getItem('color')})),
        structure:new Bag(),seriesOptions:options,legend:true,axes:true,theme:CHART_THEME};
}

test('ECharts cartesian series and value axes take the seriesOptions caption',()=>{
    for(const type of ['bar','line','area','horizontalBar','scatter']) {
        const option=EChartsAdapter.prototype[`render_${type}`](context());
        assert.deepEqual(option.series.map(series=>[series.id,series.name]),[['cost','Total cost'],['profit','Profit']]);
        const axes=type==='horizontalBar'?option.xAxis:option.yAxis;
        assert.deepEqual(axes.map(axis=>axis.name),['Total cost','Profit']);
    }
});

test('ECharts pie and donut series take the seriesOptions caption',()=>{
    for(const type of ['pie','donut']) {
        const option=EChartsAdapter.prototype[`render_${type}`](context(['cost']));
        assert.deepEqual([option.series[0].id,option.series[0].name],['cost','Total cost']);
    }
});

test('a measure without caption keeps its field as the series name',()=>{
    const options=new Bag({cost:new Bag({axis:'left',color:'#123456'})});
    const option=EChartsAdapter.prototype.render_bar(context(['cost'],options));
    assert.equal(option.series[0].name,'cost');
    assert.equal(option.yAxis[0].name,'cost');
});

test('Plotly traces and value axes take the seriesOptions caption',()=>{
    const adapter=new PlotlyAdapter(null);
    const figure=adapter.render_bar(context());
    assert.deepEqual(figure.data.map(trace=>trace.name),['Total cost','Profit']);
    assert.equal(figure.layout.yaxis.title.text,'Total cost');
    assert.equal(figure.layout.yaxis2.title.text,'Profit');
    assert.equal(adapter.render_pie(context(['cost'])).data[0].name,'Total cost');
});

test('uPlot series labels and axis labels take the seriesOptions caption',()=>{
    const figure=new UPlotAdapter(null).render_line(context());
    assert.deepEqual(figure.fields,['cost','profit']);
    assert.deepEqual(figure.captions,['Total cost','Profit']);
});

test('Vega legend labels and axis titles take the seriesOptions caption; the color domain keeps the field',async()=>{
    const spec=new VegaAdapter(null).render_bar(context());
    assert.deepEqual(spec.scales.find(scale=>scale.name==='color').domain,['cost','profit']);
    assert.deepEqual(spec.axes.slice(1).map(axis=>axis.title),['Total cost','Profit']);
    const view=new View(parse(spec),{renderer:'none'}).width(640).height(400);
    try {
        const svg=await view.toSVG();
        assert.match(svg,/>Total cost</);
        assert.match(svg,/>Profit</);
    } finally {view.finalize();}
});
