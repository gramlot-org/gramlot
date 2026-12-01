import {Bag} from '@genrojs/bag';
import {chartPalette} from './chart-domains.js';
import {chartCaption,chartHierarchy} from './chart-type-data.js';

/** Level labels on sectors wide enough to hold one, truncated; the tooltip carries the full name. */
const SUNBURST_LABEL={rotate:0,minAngle:24,overflow:'truncate',width:96};

/** The `label` Bag in the seriesOptions of the measure, merged over the default label. */
function sunburstLabel(seriesOptions,field) {
    const label=seriesOptions?.getItem(field)?.getItem('label');
    if(label==null)return {...SUNBURST_LABEL};
    if(!(label instanceof Bag))throw new TypeError(`seriesOptions.${field}.label requires a Bag`);
    return {...SUNBURST_LABEL,...label.asDict()};
}

/** Concentric rings from a nested Bag, the top level at the center. */
export function chartSunburstOptions(context) {
    const data=chartHierarchy(context,'Sunburst',chartPalette);
    const [field]=context.fields;
    return {backgroundColor:'#ffffff',tooltip:{trigger:'item',formatter:'{b}: {c}'},
        series:[{id:field,name:chartCaption(context.seriesOptions,field),type:'sunburst',radius:[0,'92%'],center:['50%','50%'],
            sort:null,nodeClick:'rootToNode',label:sunburstLabel(context.seriesOptions,field),
            itemStyle:{borderColor:'#ffffff',borderWidth:1},data}]};
}
