import {Bag} from '@genrojs/bag';

/** Cell and caption reading shared by the funnel, radar, parallel, heatmap, sankey, candlestick, boxplot, treemap and sunburst builders. */

/** A missing measure is no value; any other non-number is an error. Zero stays zero. */
export function chartCell(view,row,field) {
    const value=view.value(row,field);
    if(value==null)return null;
    if(typeof value!=='number'||!Number.isFinite(value))throw new TypeError(`Measure ${field} requires finite numeric values or empty cells`);
    return value;
}
/** Category text: dates as ISO days, everything else as text. */
export function chartName(value,field) {
    if(value instanceof Date&&Number.isFinite(value.getTime()))return value.toISOString().slice(0,10);
    if(['string','number','boolean'].includes(typeof value)&&!(typeof value==='number'&&!Number.isFinite(value)))return String(value);
    throw new TypeError(`Choose a ${field} column with text, numeric, boolean or date values`);
}
/** Measure caption from seriesOptions, falling back to the field code. */
export function chartCaption(seriesOptions,field) {
    const caption=seriesOptions?.getItem(field)?.getItem('caption');
    return typeof caption==='string'&&caption?caption:field;
}
/** Number from the series options of a measure (for example `max`), or null. */
export function chartSeriesNumber(seriesOptions,field,key) {
    const value=seriesOptions?.getItem(field)?.getItem(key);
    return typeof value==='number'&&Number.isFinite(value)?value:null;
}
/** Text from the series options of a measure (for example a color), or null. */
export function chartSeriesText(seriesOptions,field,key) {
    const value=seriesOptions?.getItem(field)?.getItem(key);
    return typeof value==='string'&&value?value:null;
}

/** Colour of a node from its `color` attribute: `#rgb` or `#rrggbb`, or null when the node has none. */
function hierarchyColor(node,name) {
    const color=node.getAttr('color');
    if(color==null)return null;
    if(typeof color!=='string'||!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color))throw new TypeError(`Node ${name} has color ${String(color)}: write it as #rgb or #rrggbb.`);
    return color.length===4?'#'+[...color.slice(1)].map(digit=>digit+digit).join(''):color.toLowerCase();
}
// A branch can use any author-supplied hex color. Choose the higher contrast ink.
function chartLabelColor(color) {
    const [r,g,b]=[1,3,5].map(start=>{
        const c=parseInt(color.slice(start,start+2),16)/255;
        return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
    });
    const luminance=0.2126*r+0.7152*g+0.0722*b;
    return (luminance+0.05)**2>0.0525?'#000000':'#ffffff';
}

/** Shade of a branch colour for child `index` of `count`: the colour mixed with white, more for each next sibling. */
export function hierarchyShade(color,index,count) {
    const amount=0.6*(index+1)/(count+1);
    return '#'+[1,3,5].map(start=>{
        const channel=parseInt(color.slice(start,start+2),16);
        return Math.round(channel+(255-channel)*amount).toString(16).padStart(2,'0');
    }).join('');
}

/**
 * Nested Bag read as a tree of `{name,value,children?,itemStyle}` for treemap and sunburst.
 * Needs `rowMode='attributes'`: every node carries the caption and the measure as attributes.
 * The top level is read through the view; deeper levels read the attributes of each BagNode.
 * A node whose value is a Bag is a parent, any other node is a leaf. A parent's value is the sum of its children,
 * so a parent carrying the measure is an error. A null leaf is skipped, a negative leaf is an error,
 * a parent whose leaves are all skipped is skipped. Each top-level node takes one palette color.
 * Each child takes its own shade of the colour of its parent. A `color` attribute sets the colour of a node
 * and is the base of the shades of its descendants.
 */
export function chartHierarchy({view,category,fields},typeLabel,palette,labelColor) {
    if(view.rowMode!=='attributes')throw new TypeError(`${typeLabel} needs rowMode='attributes': each node carries the caption and the measure as attributes.`);
    const [field]=fields;
    if(category==='color'||field==='color')throw new TypeError(`${typeLabel} reserves the attribute color for the colour of a node: give the caption and the measure other names.`);
    const attributes={value:(node,key)=>node.getAttr(key)};
    const read=(nodes,reader,colorFor)=>nodes.flatMap((node,index)=>{
        const name=chartName(reader.value(node,category),category);
        const color=hierarchyColor(node,name)??colorFor(index,nodes.length);
        const label={color:labelColor??chartLabelColor(color)};
        const children=node.staticValue;
        if(children instanceof Bag) {
            if(node.getAttr(field)!=null)throw new TypeError(`Node ${name} has children and carries ${field}: the value of a parent is the sum of its children. Remove the attribute from ${name}.`);
            const items=read(children.getNodes(),attributes,(child,count)=>hierarchyShade(color,child,count));
            if(!items.length)return [];
            return [{name,value:items.reduce((sum,item)=>sum+item.value,0),children:items,itemStyle:{color},label}];
        }
        const value=chartCell(reader,node,field);
        if(value===null)return [];
        if(value<0)throw new TypeError(`Node ${name} has a negative ${field}: areas cannot be negative.`);
        return [{name,value,itemStyle:{color},label}];
    });
    const top=view.getRows();
    return top.flatMap((node,index)=>read([node],view,()=>palette[index%palette.length]));
}
