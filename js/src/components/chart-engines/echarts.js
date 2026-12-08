import {randomId} from '../../random-id.js';
import {loadLibrary} from '../../libraries.js';
import {chartType} from '../chart-types/index.js';
import {chartPalette} from '../chart-domains.js';
import {cartesianOptions} from './echarts-options.js';
import {chartBar3DOptions} from '../chart-bar3d-options.js';
import {chartSpatialOptions} from '../chart-spatial-options.js';
import {chartGeographicOptions,chartPolygonGeoJSON} from '../chart-geographic-options.js';
import {chartMapBar3DOptions} from '../chart-map-bar3d-options.js';
import {chartMapOptions} from '../chart-map-options.js';
import {chartFunnelOptions} from '../chart-funnel-options.js';
import {chartRadarOptions} from '../chart-radar-options.js';
import {chartParallelOptions} from '../chart-parallel-options.js';
import {chartHeatmapOptions} from '../chart-heatmap-options.js';
import {chartSankeyOptions} from '../chart-sankey-options.js';
import {chartCandlestickOptions} from '../chart-candlestick-options.js';
import {chartBoxplotOptions} from '../chart-boxplot-options.js';
import {chartTreemapOptions} from '../chart-treemap-options.js';
import {chartSunburstOptions} from '../chart-sunburst-options.js';

let echarts;
export class EChartsAdapter {
    static label='ECharts';
    /** ECharts, and ECharts GL for a 3D type, on first use. The UMD build of ECharts GL registers itself
     * into the ECharts it reads from the window property `echarts`. */
    static async load(type,document) {
        echarts=await loadLibrary('echarts',document,()=>import('echarts/dist/echarts.esm.min.mjs'));
        if(chartType(type).threeD) {
            document.defaultView.echarts=echarts;
            await loadLibrary('echartsGl',document,()=>import('echarts-gl/dist/echarts-gl.min.js'));
        }
    }
    #chart; #type; #element; #options; #renderer; #theme;
    #mapName=`chart_${randomId()}`; #mapData;
    constructor(element,options={}) { this.#element=element;this.#options=options; }
    #bindSelection() {
        this.#chart.on('click',event=>{
            if(this.#type==='mapBar3D' && event.seriesType==='bar3D')this.#options.onTerritorySelect?.(event.name);
            if(this.#type==='map' && event.componentType==='series' && event.seriesType==='map')this.#options.onTerritorySelect?.(event.name);
        });
    }
    validate(context) { return this[`render_${context.type.id}`](context); }
    /** ECharts takes the theme only at init: a new renderer or new theme colours create the chart again. */
    update(context,option) {
        this.#type=context.type.id;
        const renderer=context.type.threeD?'canvas':(this.#options.renderer ?? 'canvas');
        const theme=JSON.stringify(context.theme);
        if(!this.#chart || renderer!==this.#renderer || theme!==this.#theme) {
            this.#chart?.dispose();
            this.#chart=echarts.init(this.#element,echartsTheme(context.theme),{...this.#options,renderer});
            this.#renderer=renderer;this.#theme=theme;this.#bindSelection();
        }
        if(!context.legend)option.legend={show:false};
        if(!context.axes)hideAxes(option,context.legend);
        this.#chart.setOption(option,{notMerge:true});
    }
    render_bar(context) { return cartesianOptions(context,{seriesType:'bar'}); }
    render_line(context) { return cartesianOptions(context,{seriesType:'line'}); }
    render_area(context) { return cartesianOptions(context,{seriesType:'line',area:true}); }
    render_stackedBar(context) { return cartesianOptions(context,{seriesType:'bar',stacked:true}); }
    render_stackedArea(context) { return cartesianOptions(context,{seriesType:'line',area:true,stacked:true}); }
    render_horizontalBar(context) { return cartesianOptions(context,{seriesType:'bar',horizontal:true}); }
    render_pie(context) { return cartesianOptions(context,{seriesType:'pie',radial:true}); }
    render_donut(context) { return cartesianOptions(context,{seriesType:'pie',radial:true,donut:true}); }
    render_scatter(context) { return cartesianOptions(context,{seriesType:'scatter',scatter:true}); }
    render_bar3D({view,category,structure,fields,settings,domains}) {
        return chartBar3DOptions(view,category,structure.getItem('secondCaptionField'),fields,settings,domains);
    }
    render_line3D(context) { return this.#spatial(context,'line3D'); }
    render_scatter3D(context) { return this.#spatial(context,'scatter3D'); }
    render_surface(context) { return this.#spatial(context,'surface'); }
    #spatial({view,category,structure,fields,settings,domains},type) {
        return chartSpatialOptions(view,type,category,structure.getItem('secondCaptionField'),fields,settings,domains);
    }
    #map(geoJSON) {
        if(geoJSON!==this.#mapData) { echarts.registerMap(this.#mapName,geoJSON);this.#mapData=geoJSON; }
        return this.#mapName;
    }
    render_map({view,category,structure,seriesOptions,domains,theme}) {
        const field=structure.getItem('mapValueField'),geoJSON=structure.getItem('geoJSON');
        const option=chartMapOptions(view,category,field,structure.getItem('mapLabelField'),this.#mapName,geoJSON,seriesOptions.getItem(field)?.getItem('caption'),domains,structure.getItem('mapLabelMode') ?? 'value',theme);
        this.#map(geoJSON);return option;
    }
    render_mapBar3D(context) {
        const geoJSON=context.structure.getItem('geoJSON');
        const option=chartMapBar3DOptions(context,this.#mapName);this.#map(geoJSON);return option;
    }
    render_map3D(context) { return this.#geographic(context,'map3D',context.structure.getItem('geoJSON')); }
    render_lines3D(context) { return this.#geographic(context,'lines3D',context.structure.getItem('geoJSON')); }
    render_polygons3D(context) {
        return this.#geographic(context,'polygons3D',chartPolygonGeoJSON(context.view,context.category,context.structure.getItem('geometryField')));
    }
    #geographic({view,category,structure,fields,settings,theme},type,geoJSON) {
        const option=chartGeographicOptions(view,type,category,structure.getItem('geometryField'),fields,settings,this.#mapName,geoJSON,theme);
        this.#map(geoJSON);return option;
    }
    render_funnel(context) { return chartFunnelOptions(context); }
    render_radar(context) { return chartRadarOptions(context); }
    render_parallel(context) { return chartParallelOptions(context); }
    render_heatmap(context) { return chartHeatmapOptions(context); }
    render_sankey(context) { return chartSankeyOptions(context); }
    render_candlestick(context) { return chartCandlestickOptions(context); }
    render_boxplot(context) { return chartBoxplotOptions(context); }
    render_treemap(context) { return chartTreemapOptions(context); }
    render_sunburst(context) { return chartSunburstOptions(context); }
    svg() { return this.#chart.renderToSVGString(); }
    resize() { this.#chart?.resize(); }
    dispose() { this.#chart?.dispose();if(this.#mapData)echarts.registerMap(this.#mapName,{type:'FeatureCollection',features:[]}); }
}
/** Hide the X and Y axes: no name, tick labels, ticks or split lines. The grid takes the whole area, less the bottom space of a legend. */
function hideAxes(option,legend) {
    if(!option.xAxis && !option.yAxis)return;
    for(const key of ['xAxis','yAxis']) {
        if(option[key])option[key]=[option[key]].flat().map(axis=>({...axis,show:false}));
    }
    option.grid={...option.grid,left:0,right:0,top:0,...(legend?{}:{bottom:0})};
}
/** ECharts theme from the chart colours: background, text of the chart, title, legend and visual map, axes and split lines. */
function echartsTheme({background,text,axis,grid,fontFamily}) {
    const axisTheme={axisLine:{lineStyle:{color:axis}},axisTick:{lineStyle:{color:axis}},axisLabel:{color:text},
        nameTextStyle:{color:text},splitLine:{lineStyle:{color:[grid]}}};
    return {color:[...chartPalette],backgroundColor:background,textStyle:{color:text,fontFamily},title:{textStyle:{color:text}},legend:{textStyle:{color:text}},visualMap:{textStyle:{color:text}},
        categoryAxis:axisTheme,valueAxis:axisTheme,timeAxis:axisTheme,logAxis:axisTheme};
}
