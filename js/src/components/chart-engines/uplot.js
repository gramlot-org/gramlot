import {chartData} from '../chart-data.js';
import {chartCaption} from '../chart-type-data.js';
import {loadLibrary} from '../../libraries.js';

let loading,UPlot,styleText;
export class UPlotAdapter {
    static label='uPlot';
    static async load(type,document) {
        await (loading ??= Promise.all([loadLibrary('uplot',document,()=>import('uplot/dist/uPlot.esm.js')),
            loadLibrary('uplotStyle',document,()=>import('uplot/dist/uPlot.min.css'))])
            .then(([engine,style])=>{UPlot=engine.default;styleText=style;}));
    }
    #element; #plot; #style; #signature; #disposed=false;
    constructor(element) { this.#element=element; }
    validate(context) { return this[`render_${context.type.id}`](context); }
    render_line({view,category,fields,settings,seriesOptions,domains,legend,axes,theme}) {
        const {source,kind}=chartData(view,category,fields,domains?.dimension);
        if(source.length&&kind==='category')throw new TypeError('uPlot requires a numeric or date X field. Configuration retained.');
        if(source.some((row,index)=>index>0&&row[0]<=source[index-1][0]))
            throw new TypeError('uPlot requires distinct X values in ascending order. Prepare the store upstream. Configuration retained.');
        return {category,fields,captions:fields.map(field=>chartCaption(seriesOptions,field)),settings,domains,time:kind==='time',legend,axes,theme,
            data:[source.map(row=>kind==='time'?row[0]/1000:row[0]),
                ...fields.map((_,index)=>source.map(row=>row[index+1]))]};
    }
    update(context,figure,isCurrent=()=>true) {
        if(this.#disposed||!isCurrent())return;
        const {data,...configuration}=figure,signature=JSON.stringify(configuration);
        if(!this.#style) {
            this.#style=this.#element.ownerDocument.createElement('style');
            this.#element.append(this.#style);
        }
        if(signature!==this.#signature) {
            this.#plot?.destroy();
            const {category,fields,captions,settings,time,domains,legend,axes:showAxes,theme}=figure;
            // The plot draws axes and grid on a canvas: the theme colours go to the uPlot options.
            this.#style.textContent=styleText+`\n.uplot{color:${theme.text};background:${theme.background};font-size:12px}.u-legend{font-size:12px;max-height:90px;overflow:auto}`;
            const rect=this.#element.getBoundingClientRect();
            // A hidden axis draws no title, tick labels, ticks or grid, and uPlot gives its space to the plot.
            const axis=label=>({show:showAxes,label,stroke:theme.axis,font:'12px sans-serif',ticks:{stroke:theme.grid}});
            const scales={x:{time,...(domains?{range:()=>domains.dimension.range.map(v=>time?v/1000:v)}:{})}},axes=[{...axis(category),grid:{stroke:theme.grid}}];
            for(const side of ['left','right']) {
                const names=captions.filter((_,i)=>settings[i].axis===side);
                if(!names.length)continue;
                scales[side]={time:false,...(domains?{range:()=>domains.axes[side]}:{})};
                axes.push({...axis(names.join(', ')),scale:side,side:side==='left'?3:1,grid:{show:side==='left',stroke:theme.grid}});
            }
            // Without the legend the plot takes the whole height of the element.
            this.#plot=new UPlot({width:Math.max(1,Math.round(rect.width)),height:Math.max(1,Math.round(rect.height)-(legend?50:0)),
                pxAlign:false,scales,axes,legend:{show:legend},
                series:[{label:category},...fields.map((field,i)=>({label:captions[i],stroke:settings[i].color,scale:settings[i].axis,width:1.5}))]},data,this.#element);
            this.#signature=signature;
        } else this.#plot.setData(data);
        this.resize();
    }
    resize() {
        if(this.#disposed||!this.#plot)return;
        const rect=this.#element.getBoundingClientRect();
        // uPlot creates the .u-legend element only when the legend shows.
        const legend=this.#plot.root.querySelector('.u-legend');
        const width=Math.max(1,Math.round(rect.width));
        const height=Math.max(1,Math.floor(rect.height-(legend ? legend.getBoundingClientRect().height : 0)));
        if(this.#plot.width!==width||this.#plot.height!==height)this.#plot.setSize({width,height});
    }
    dispose() { this.#disposed=true;this.#plot?.destroy();this.#plot=null;this.#style?.remove(); }
}
