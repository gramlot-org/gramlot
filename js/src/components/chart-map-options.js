import {CHART_THEME} from './chart-theme.js';
import {chartMapLabel,chartMapColors} from './chart-map-labels.js';
import {chartMapData} from './chart-map-data.js';

/** A choropleth consumes explicit store measures; business ratios stay with their data owner. */
export function chartMapOptions(view,nameField,valueField,labelField,mapName,geoJSON,caption,domains,labelMode='value',theme=CHART_THEME) {
    const {data,labels,...extent}=chartMapData(view,nameField,valueField,labelField,geoJSON);
    const {min,max,signed}=domains?domains.map:extent;
    const format=value=>Number(value).toLocaleString('en-GB',{maximumFractionDigits:2});
    const title=caption || valueField;
    return {title:{text:title,left:'center',top:8,textStyle:{fontSize:14}},
        tooltip:{trigger:'item',renderMode:'richText',formatter:params=>`${labels.get(params.name) || params.name}\n${title}: ${Number.isFinite(params.value)?format(params.value):'No data'}`},
        visualMap:{type:'continuous',min,max,seriesIndex:0,dimension:0,calculable:true,orient:'horizontal',left:'center',bottom:12,
            itemWidth:12,itemHeight:180,precision:2,formatter:format,
            inRange:{color:signed?['#b73548','#f7f7f7','#2166ac']:chartMapColors},outOfRange:{color:theme.grid}},
        series:[{name:title,type:'map',map:mapName,preserveAspect:'contain',aspectScale:1,roam:true,top:42,bottom:70,left:20,right:20,
            itemStyle:{areaColor:theme.grid,borderColor:theme.background,borderWidth:0.45},
            label:{show:true,color:theme.text,fontSize:11,textBorderColor:theme.background,textBorderWidth:3,
                formatter:params=>chartMapLabel(labels.get(params.name) || params.name,params.value,labelMode)},labelLayout:{hideOverlap:true},
            emphasis:{label:{show:true},itemStyle:{borderColor:theme.text,borderWidth:2}},data}]};
}
