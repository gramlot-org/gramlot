import {Bag} from '@genrojs/bag';
import {chartData} from '../chart-data.js';
import {chartCaption} from '../chart-type-data.js';
import {loadLibrary} from '../../libraries.js';

// Faceted series do not have a shared row index. Find the nearest visible point
// on each series in canvas coordinates, including unordered scatter observations.
function nearestPoint(plot,index) {
    const [xs,ys]=plot.data[index];
    const scale=plot.series[index].scale;
    let best=Infinity,nearest=null;
    for(let i=0;i<xs.length;i++) {
        if(ys[i]===null)continue;
        const dx=plot.valToPos(xs[i],'x')-plot.cursor.left;
        const dy=plot.valToPos(ys[i],scale)-plot.cursor.top;
        const distance=dx*dx+dy*dy;
        if(distance<best){best=distance;nearest=i;}
    }
    return nearest;
}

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
    render_line(context) { return this.#cartesian(context,'line'); }
    render_bar(context) { return this.#cartesian(context,'bar'); }
    render_area(context) { return this.#cartesian(context,'area'); }
    render_scatter(context) { return this.#cartesian(context,'scatter'); }
    #cartesian({view,category,fields,settings,seriesOptions,domains,legend,axes,theme,engineOptions},type) {
        if(engineOptions!=null && !(engineOptions instanceof Bag))throw new TypeError('engineOptions requires a Bag');
        const option=key=>engineOptions?.getItem(key);
        const mapping=option('xFields');
        if(mapping!=null && !(mapping instanceof Bag))throw new TypeError('xFields requires a Bag');
        const independent=mapping!=null;
        if(independent && (type==='bar'||domains))throw new TypeError('Independent X columns require line, area or scatter without fixed domains');
        const xFields=fields.map(field=>mapping?.getItem(field) ?? category);
        if(xFields.some(field=>typeof field!=='string'||!field))throw new TypeError('xFields requires column names');
        const scatter=type==='scatter',faceted=independent||scatter;
        const columns=faceted?fields.map((field,i)=>chartData(view,xFields[i],[field],domains?.dimension,true)):
            [chartData(view,category,fields,domains?.dimension,true)];
        const {source,kind}=columns[0];
        const ordinal=kind==='category'||option('xScale')==='ordinal';
        if(columns.some(column=>column.kind!==kind))throw new TypeError('X columns must have the same type');
        if(faceted&&ordinal)throw new TypeError('Scatter and independent X columns require numeric or date X values');
        const time=kind==='time'&&!ordinal;
        const scale=key=>{
            const value=option(key) ?? 'linear';
            if(!['linear','log',key==='xScale'?'ordinal':'asinh'].includes(value))throw new TypeError('Invalid uPlot scale: '+key);
            return value;
        };
        const xScale=scale('xScale'),leftScale=scale('leftScale'),rightScale=scale('rightScale');
        if(xScale==='log'&&(kind!=='value'||type==='bar'))throw new TypeError('Logarithmic X needs a numeric line, area or scatter chart');
        const labels=ordinal?(domains?.dimension.values ?? source.map(row=>row[0])):null;
        const positions=ordinal?new Map(labels.map((label,index)=>[label,index])):null;
        const coordinate=value=>ordinal?positions.get(value):time?value/1000:value;
        for(const column of columns) {
            let previous=-Infinity;
            for(const row of column.source) {
                const x=coordinate(row[0]);
                if(!scatter&&x<=previous)throw new TypeError('uPlot requires distinct X values in ascending order. Prepare the store upstream. Configuration retained.');
                if(xScale==='log'&&x<=0)throw new TypeError('Logarithmic X requires positive values');
                previous=x;
            }
        }
        const data=faceted?[null,...columns.map(({source})=>[source.map(r=>coordinate(r[0])),source.map(r=>r[1])])]:
            [source.map(r=>coordinate(r[0])),...fields.map((_,i)=>source.map(r=>r[i+1]))];
        const styles=fields.map((field,i)=>{
            const style=seriesOptions.getItem(field);
            const path=style.getItem('path') ?? 'linear',width=style.getItem('width') ?? 1.5;
            const dash=style.getItem('dash'),fill=style.getItem('fill'),points=style.getItem('points');
            const size=style.getItem('size'),spanGaps=style.getItem('spanGaps') ?? false;
            if(!['linear','stepped','spline'].includes(path))throw new TypeError('Invalid line path for '+field);
            if(!Number.isFinite(width)||width<0||size!=null&&(!Number.isFinite(size)||size<=0))throw new TypeError('Invalid width or point size for '+field);
            if(dash!=null&&(!Array.isArray(dash)||dash.some(n=>!Number.isFinite(n)||n<0)))throw new TypeError('dash requires an array of nonnegative lengths');
            if(fill!=null&&typeof fill!=='string')throw new TypeError('fill requires a CSS colour');
            if(typeof spanGaps!=='boolean'||points!=null&&typeof points!=='boolean')throw new TypeError('points and spanGaps require booleans');
            if((settings[i].axis==='left'?leftScale:rightScale)==='log') {
                const values=faceted?data[i+1][1]:data[i+1];
                if(type==='bar'||values.some(v=>v!=null&&v<=0)||domains?.axes[settings[i].axis][0]<=0)
                    throw new TypeError('Logarithmic measures require positive values and bounds without a zero baseline');
            }
            return {path,width,dash,fill,points,size,spanGaps};
        });
        const bands=option('bands');
        if(bands!=null&&(!(bands instanceof Bag)||faceted||type==='bar'))throw new TypeError('bands requires a Bag on an aligned line or area');
        const ranges=bands?.getNodes().map(node=>{
            const band=node.getValue();
            if(!(band instanceof Bag))throw new TypeError('Each band requires a Bag');
            const {upper,lower,fill}=band.asDict(),a=fields.indexOf(upper),b=fields.indexOf(lower);
            if(a<0||b<0||a===b||settings[a].axis!==settings[b].axis||typeof fill!=='string')
                throw new TypeError('A band requires upper and lower measures on one axis and a fill colour');
            return {series:[a+1,b+1],fill};
        }) ?? [];
        const timeZone=option('timeZone'),syncKey=option('syncKey'),focus=option('focusProximity');
        if(timeZone!=null&&typeof timeZone!=='string')throw new TypeError('timeZone requires an IANA name');
        if(timeZone)new Intl.DateTimeFormat('en',{timeZone});
        if(syncKey!=null&&typeof syncKey!=='string')throw new TypeError('syncKey requires text');
        if(focus!=null&&(!Number.isFinite(focus)||focus<0))throw new TypeError('focusProximity requires a nonnegative distance');
        let step;
        if(type==='bar') {
            const xs=domains&&!ordinal?domains.dimension.values.map(coordinate).sort((a,b)=>a-b):data[0];
            step=ordinal?1:Infinity;
            for(let i=1;i<xs.length;i++)step=Math.min(step,xs[i]-xs[i-1]);
            if(!Number.isFinite(step))step=domains?(domains.dimension.range[1]-domains.dimension.range[0])/(time?1000:1):1;
        }
        return {type,category,fields,captions:fields.map(field=>chartCaption(seriesOptions,field)),settings,domains,time,legend,axes,theme,
            labels:labels&&kind==='time'?labels.map(v=>new Date(v).toISOString()):labels,styles,faceted,xFields,xScale,leftScale,rightScale,bands:ranges,timeZone,syncKey,focus,step,data};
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
            this.#plot=null;this.#signature=null;
            const {category,fields,captions,settings,time,domains,legend,axes:showAxes,theme}=figure;
            // The plot draws axes and grid on a canvas: the theme colours go to the uPlot options.
            this.#style.textContent=styleText+`\n.uplot{color:${theme.text};background:${theme.background};font:var(--gramlot-sys-typescale-body-small-size,12px) var(--gramlot-font-ui,sans-serif)}.u-legend{font:inherit;max-height:90px;overflow:auto}`;
            const rect=this.#element.getBoundingClientRect();
            // A hidden axis draws no title, tick labels, ticks or grid, and uPlot gives its space to the plot.
            const axis=label=>({show:showAxes,label,stroke:theme.axis,font:`12px ${theme.fontFamily}`,labelFont:`12px ${theme.fontFamily}`,ticks:{stroke:theme.grid}});
            const {type,labels,styles,faceted,xScale,leftScale,rightScale,bands,timeZone,syncKey,focus,step}=figure;
            const x={time,distr:xScale==='log'?3:1};
            const xAxis={...axis(faceted?[...new Set(figure.xFields)].join(', '):category),grid:{stroke:theme.grid}};
            const dimension=domains?.dimension;
            const first={label:category};
            if(labels) {
                const label=v=>labels[v]===undefined?'':String(labels[v]);
                first.value=(_,v)=>label(v);
                xAxis.values=(_,ticks)=>ticks.map(label);
                xAxis.incrs=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000];
                x.range=()=>type==='bar'?[-.5,labels.length-.5]:[0,Math.max(1,labels.length-1)];
            } else if(dimension) {
                const [low,high]=dimension.range.map(v=>time?v/1000:v);
                x.range=()=>type==='bar'?[low-step/2,high+step/2]:[low,high];
            } else if(type==='bar') {
                x.range=(_,low,high)=>[low-step/2,high+step/2];
            }
            const scales={x},axes=[xAxis];
            for(const side of ['left','right']) {
                const names=captions.filter((_,i)=>settings[i].axis===side);
                if(!names.length)continue;
                const mode=side==='left'?leftScale:rightScale;
                const scale=scales[side]={time:false,distr:mode==='log'?3:mode==='asinh'?4:1};
                if(domains)scale.range=()=>domains.axes[side];
                else if(type==='bar'||(type==='area'&&mode==='linear'))
                    scale.range=(_,min,max)=>UPlot.rangeNum(Math.min(0,min),Math.max(0,max),.1,true);
                axes.push({...axis(names.join(', ')),scale:side,side:side==='left'?3:1,grid:{show:side==='left',stroke:theme.grid}});
            }
            const cursor=faceted?{dataIdx:nearestPoint}:{};
            if(syncKey)cursor.sync={key:syncKey,scales:['x',null]};
            if(focus!=null)cursor.focus={prox:focus};
            const series=[first,...settings.map(({axis,color},i)=>{
                const {path,width,dash,fill,points,size,spanGaps}=styles[i];
                const line={label:captions[i],stroke:color,scale:axis,width,spanGaps};
                if(faceted)line.facets=[{scale:'x',auto:true,sorted:0},{scale:axis,auto:true,sorted:0}];
                if(type==='bar') {
                    // The X values stay at group centres for the cursor. Offset only the rectangles.
                    const slot=step*.6/fields.length;
                    line.paths=UPlot.paths.bars({size:[.6,Infinity,0],disp:{
                        x0:{unit:1,values:u=>u.data[0].map(v=>v-step*.3+i*slot)},
                        size:{unit:1,values:()=>[slot]}
                    }});
                    line.width=0;
                    line.fill=fill??color;
                    line.points={show:false};
                } else if(type==='scatter') {
                    line.paths=UPlot.paths.points();
                    line.width=0;line.fill=fill??color;
                    line.points={show:false,size:size??7,width:0};
                } else {
                    line.paths=UPlot.paths[path]({});
                    if(dash)line.dash=dash;
                    if(fill||type==='area')line.fill=fill??color+'4d';
                    line.points={};
                    if(points!=null||faceted)line.points.show=points??false;
                    if(size!=null)line.points.size=size;
                    if(faceted&&points)line.points.filter=(u,index)=>Array.from(u.data[index][0].keys());
                }
                return line;
            })];
            const options={width:Math.max(1,Math.round(rect.width)),height:Math.max(1,Math.round(rect.height)-(legend?50:0)),
                mode:faceted?2:1,pxAlign:false,scales,axes,legend:{show:legend},series,cursor,bands};
            if(time&&timeZone)options.tzDate=timestamp=>UPlot.tzDate(new Date(timestamp*1000),timeZone);
            this.#plot=new UPlot(options,data,this.#element);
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
