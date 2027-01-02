import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag} from '@genrojs/bag';
import charts from '../src/components/charts.js';
import {BagCollectionStore} from '../src/stores/bag-collection-store.js';
import {BagCollectionView} from '../src/stores/bag-collection-view.js';
import {ChartRenderer,chartContext} from '../src/components/chart-renderer.js';
import {CHART_THEME,chartTheme} from '../src/components/chart-theme.js';
import {chartPalette} from '../src/components/chart-domains.js';
import {EChartsAdapter} from '../src/components/chart-engines/echarts.js';
import {PlotlyAdapter} from '../src/components/chart-engines/plotly.js';
import {VegaAdapter} from '../src/components/chart-engines/vega.js';
import {UPlotAdapter} from '../src/components/chart-engines/uplot.js';
import {optionsAddress} from './helpers/chart-options.js';

await EChartsAdapter.load('bar',new JSDOM('').window.document);

const DARK={background:'#1b293b',text:'#edf2fa',axis:'#b8c4d4',grid:'#435064',fontFamily:'Roboto, sans-serif'};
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
    assert.deepEqual(chartTheme(document.getElementById('chart')),{background:'#1b293b',text:'#edf2fa',axis:CHART_THEME.axis,grid:'#435064',fontFamily:'Roboto, sans-serif'});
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
            assert.deepEqual(spec.config.axis,{labelFont:DARK.fontFamily,titleFont:DARK.fontFamily,labelColor:DARK.text,titleColor:DARK.text,domainColor:DARK.axis,tickColor:DARK.axis,gridColor:DARK.grid});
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

test('ECharts: the legend of many series stays on one line below the category labels',()=>{
    const names=['Genova','Imperia','La Spezia','Savona','Liguria','Torino','Alessandria','Asti'];
    const months=['M0','M1','M2','M3','M4','M5'];
    const data=new Bag(),rows=new Bag();data.setItem('rows',rows);data.setBackref();
    for(const [i,month] of months.entries())rows.setItem(`r${i}`,null,{month,...Object.fromEntries(names.map((name,k)=>[`s${k}`,10*i+k]))});
    const series=new Bag(Object.fromEntries(names.map((caption,k)=>[`s${k}`,new Bag({caption,axis:'left',color:'#378add'})])));
    const view=new BagCollectionView(new BagCollectionStore(data,'rows','attributes'));view.connect();
    // SVG text is centred on its y attribute, moved by the translation.
    const centre=(svg,text)=>{
        const attributes=svg.match(new RegExp(`<text([^>]*)>${text}</text>`))?.[1];
        assert.ok(attributes,text);
        return Number(attributes.match(/ y="([^"]+)"/)?.[1] ?? 0)+Number(attributes.match(/translate\(\S+ ([^)\s]+)\)/)?.[1] ?? 0);
    };
    try {
        for(const chartType of ['bar','stackedBar','line']) {
            const chart=new ChartRenderer(null,view,{renderer:'svg',ssr:true,width:620,height:400});
            try {
                chart.update(new Bag({chartType,captionField:'month',valueFields:names.map((name,k)=>`s${k}`).join(',')}),optionsAddress(series));
                const svg=chart.svg(),legend=names.map(name=>centre(svg,name)),labels=months.map(month=>centre(svg,month));
                assert.equal(new Set(legend).size,1,`${chartType}: ${legend}`);
                // Both texts are 12px high.
                assert.ok(legend[0]-Math.max(...labels)>=12,`${chartType}: ${labels} / ${legend}`);
            } finally {chart.dispose();}
        }
    } finally {view.disconnect();}
});

test('static pie and donut share category colors across engines and leave explicit measure colors alone',()=>{
    const view=rowsView();
    try {
        assert.equal(new Set(chartPalette).size,9);
        for(const chartType of ['pie','donut']) {
            const context=chartContext(view,new Bag({chartType,captionField:'name',valueFields:'amount'}),seriesOptions);
            for(const theme of [CHART_THEME,DARK]) {
                context.theme=theme;
                const series=new EChartsAdapter(null).validate(context).series[0];
                assert.deepEqual(series.data.map(item=>item.itemStyle.color),chartPalette.slice(0,3));
                assert.equal(series.labelLine.lineStyle.opacity,1);
                const plotly=new PlotlyAdapter(null).validate(context).data[0];
                assert.deepEqual(plotly.marker.colors,chartPalette.slice(0,3));
                assert.equal(plotly.insidetextfont.color,'#ffffff');
                if(chartType==='pie') {
                    const vega=new VegaAdapter(null).validate(context);
                    assert.deepEqual(vega.scales[0].range,chartPalette);
                    assert.equal(vega.marks[1].encode.update.fill.value,'#ffffff');
                }
            }
        }
        assert.equal(seriesOptions.getItem('amount.color'),'#5470c6');
    } finally {view.disconnect();}
});
