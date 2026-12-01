import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag} from '@genrojs/bag';
import charts from '../src/components/charts.js';
import {BagCollectionStore} from '../src/stores/bag-collection-store.js';
import {BagCollectionView} from '../src/stores/bag-collection-view.js';
import {ChartRenderer,chartContext} from '../src/components/chart-renderer.js';
import {CHART_THEME,chartTheme} from '../src/components/chart-theme.js';
import {EChartsAdapter} from '../src/components/chart-engines/echarts.js';
import {PlotlyAdapter} from '../src/components/chart-engines/plotly.js';
import {VegaAdapter} from '../src/components/chart-engines/vega.js';
import {UPlotAdapter} from '../src/components/chart-engines/uplot.js';
import {optionsAddress} from './helpers/chart-options.js';

await EChartsAdapter.load('bar',new JSDOM('').window.document);

const DARK={background:'#1b293b',text:'#edf2fa',axis:'#b8c4d4',grid:'#435064'};
const seriesOptions=new Bag({amount:new Bag({axis:'left',color:'#5470c6'})});

function rowsView() {
    const data=new Bag(),rows=new Bag();data.setItem('rows',rows);data.setBackref();
    for(const [i,amount] of [15,24,9].entries())rows.setItem(`r${i}`,null,{x:i+1,name:`N${i}`,amount});
    const view=new BagCollectionView(new BagCollectionStore(data,'rows','attributes'));view.connect();
    return view;
}

test('chartView declares legend: boolean, default true, read binding; the chart type elements inherit it',()=>{
    const elements=charts.toDocument().elements;
    for(const name of ['chartView','chartLine','chartBar']) {
        const legend=elements[name].attributes.parameters.find(parameter=>parameter.name==='legend');
        assert.ok(legend,name);
        assert.equal(legend.has_default,true,name);
        assert.equal(legend.default,true,name);
    }
    const spec=charts.components.find(component=>component.name==='chartView').parameters.legend;
    assert.deepEqual(spec,{dtype:'B',default:true,binding:'read'});
});

test('chartContext: the legend shows unless the structure sets legend false; the theme is CHART_THEME',()=>{
    const view=rowsView();
    try {
        const structure=new Bag({chartType:'line',captionField:'x',valueFields:'amount'});
        assert.equal(chartContext(view,structure,seriesOptions).legend,true);
        structure.setItem('legend',true);
        assert.equal(chartContext(view,structure,seriesOptions).legend,true);
        structure.setItem('legend',false);
        assert.equal(chartContext(view,structure,seriesOptions).legend,false);
        assert.equal(chartContext(view,structure,seriesOptions).theme,CHART_THEME);
    } finally {view.disconnect();}
});

test('chartTheme reads the theme tokens and keeps CHART_THEME for a token that the page does not define',()=>{
    const {document}=new JSDOM('<div id="chart" style="--gramlot-surface:#1b293b;--gramlot-ink:#edf2fa;--gramlot-border:#435064"></div>').window;
    assert.deepEqual(chartTheme(document.getElementById('chart')),{background:'#1b293b',text:'#edf2fa',axis:CHART_THEME.axis,grid:'#435064'});
    assert.deepEqual(chartTheme(document.body),CHART_THEME);
});

test('uPlot: the figure carries legend and theme, so a change draws the plot again',()=>{
    const view=rowsView();
    try {
        const context=chartContext(view,new Bag({chartType:'line',captionField:'x',valueFields:'amount',legend:false}),seriesOptions);
        context.theme=DARK;
        const figure=new UPlotAdapter(null).validate(context);
        assert.equal(figure.legend,false);
        assert.deepEqual(figure.theme,DARK);
    } finally {view.disconnect();}
});

test('Plotly: legend false hides the legend; background, text, axes and grid follow the theme',()=>{
    const view=rowsView(),adapter=new PlotlyAdapter(null);
    try {
        const context=chartContext(view,new Bag({chartType:'bar',captionField:'name',valueFields:'amount'}),seriesOptions);
        assert.equal(adapter.render_bar(context).layout.showlegend,true);
        context.legend=false;context.theme=DARK;
        for(const type of ['bar','line']) {
            const {layout}=adapter[`render_${type}`](context);
            assert.equal(layout.showlegend,false,type);
            assert.equal(layout.paper_bgcolor,DARK.background);
            assert.equal(layout.plot_bgcolor,DARK.background);
            assert.equal(layout.font.color,DARK.text);
            assert.equal(layout.xaxis.linecolor,DARK.axis);
            assert.equal(layout.yaxis.gridcolor,DARK.grid);
        }
    } finally {view.disconnect();}
});

test('Vega: legend false removes the legends; background, text, axes and grid follow the theme',()=>{
    const view=rowsView(),adapter=new VegaAdapter(null);
    try {
        const context=chartContext(view,new Bag({chartType:'bar',captionField:'name',valueFields:'amount'}),seriesOptions);
        assert.equal(adapter.render_bar(context).legends.length,1);
        context.legend=false;context.theme=DARK;
        for(const type of ['bar','line']) {
            const spec=adapter[`render_${type}`](context);
            assert.deepEqual(spec.legends,[],type);
            assert.equal(spec.background,DARK.background);
            assert.deepEqual(spec.config.axis,{labelColor:DARK.text,titleColor:DARK.text,domainColor:DARK.axis,tickColor:DARK.axis,gridColor:DARK.grid});
        }
    } finally {view.disconnect();}
});

test('ECharts: legend false removes the legend and the theme colours draw the background',()=>{
    const view=rowsView();
    const draw=(structure,theme)=>{
        const chart=new ChartRenderer(null,view,{renderer:'svg',ssr:true,width:640,height:320,...(theme?{theme:()=>theme}:{})});
        try { chart.update(structure,optionsAddress(seriesOptions)); return chart.svg(); }
        finally { chart.dispose(); }
    };
    try {
        const structure=new Bag({chartType:'bar',captionField:'name',valueFields:'amount'});
        const shown=draw(structure);
        assert.match(shown,/fill="#ffffff"/);
        structure.setItem('legend',false);
        const hidden=draw(structure,DARK);
        assert.match(hidden,new RegExp(`fill="${DARK.background}"`));
        assert.doesNotMatch(hidden,/fill="#ffffff"/);
        // The legend writes the series name once more than the axis name.
        const count=svg=>svg.match(/>amount</g)?.length ?? 0;
        assert.equal(count(hidden),count(shown)-1);
    } finally {view.disconnect();}
});
