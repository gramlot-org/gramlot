import {Bag} from '@genrojs/bag';
import {chartType} from './chart-types/index.js';
import {requireChartCapability} from './chart-engines/index.js';
import {checkChartSyntax} from './chart-syntax.js';
import {CHART_THEME} from './chart-theme.js';

/** Engine-independent context of one draw, built from values read at the draw. Reading it never rewrites Data. */
export function chartContext(view,structure,seriesOptions,doc) {
        if (!(seriesOptions instanceof Bag)) throw new TypeError('seriesOptions requires a Bag');
        const type = chartType(structure.getItem('chartType'));
        const category = structure.getItem('captionField');
        const fields = checkChartSyntax(type, structure, doc);
        const settings = fields.map(field => {
            const options = seriesOptions.getItem(field);
            if (!(options instanceof Bag)) throw new TypeError(`Missing seriesOptions for ${field}`);
            const axis = options.getItem('axis'), color = options.getItem('color');
            if (!['left','right'].includes(axis) || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
                throw new TypeError('Series requires left/right axis and a six-digit hex color');
            }
            return {axis,color};
        });
    // legend is a chartView parameter with default true: only an explicit false hides the legend.
    // axes is a chartView parameter with default true: only an explicit false hides the axes.
    // The context draws with CHART_THEME; a renderer with a theme reader replaces it at each draw.
    return {view,category,structure,fields,settings,seriesOptions,type,legend:structure.getItem('legend')!==false,axes:structure.getItem('axes')!==false,theme:CHART_THEME};
}

/** Own an engine instance; adapters own rendering and engine-specific resources. */
export class ChartRenderer {
    #element; #view; #options; #adapter; #engine; #host; #revision=0;
    constructor(element,view,options={}) { this.#element=element;this.#view=view;this.#options=options; }
    async prepare(engine,type) { await requireChartCapability(engine,type).load(type,this.#element.ownerDocument); }
    invalidate() { this.#revision++; }
    /**
     * Draw. `structure` holds the parameter values of this draw; `seriesOptions` is the address of the
     * options Bag in Data, `{data, path}` with `data` the page's Data root. The options are read here,
     * without resolvers, where the context goes to the adapter that hands the values to the engine;
     * nothing keeps the Bag after the draw.
     */
    update(structure,{data,path,enginePath}) {
        if (typeof path !== 'string' || !path) throw new TypeError(`seriesOptions requires a Data path: ${path}`);
        const engine=structure.getItem('engine') ?? 'echarts';
        const context=chartContext(this.#view,structure,data.getItem(path,null,true),this.#element?.ownerDocument);
        if(engine==='uplot'&&enginePath!=null)context.engineOptions=data.getItem(enginePath,null,true);
        context.domains=this.#options.domains ? this.#options.domains(context) : null;
        if(this.#options.theme)context.theme=this.#options.theme();
        const Adapter=requireChartCapability(engine,context.type.id);
        const revision=++this.#revision;
        if(engine!==this.#engine) {
            this.#adapter?.dispose();this.#host?.remove();
            this.#host=null;
            if(this.#element) {
                this.#host=this.#element.ownerDocument.createElement('div');
                this.#host.style.cssText='width:100%;height:100%;position:relative';
                this.#element.append(this.#host);
            }
            this.#adapter=new Adapter(this.#host,this.#options);this.#engine=engine;
        }
        const figure=this.#adapter.validate(context);
        return this.#adapter.update(context,figure,()=>revision===this.#revision);
    }
    svg() { return this.#adapter.svg(); }
    resize() { this.#adapter?.resize(); }
    dispose() { this.invalidate();this.#adapter?.dispose();this.#adapter=null;this.#engine=null;this.#host?.remove();this.#host=null; }
}
