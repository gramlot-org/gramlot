import {Bag} from '@genrojs/bag';

/** Engine-independent 2d map configuration. */
export default {id:'map',label:'2D map',controls:['geoJSON'],threeD:false,
    doc:'Colours each territory of a GeoJSON map by one measure.',
    example:{
        title: "Compare two local territories",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{region:'West',visits:18},{region:'East',visits:29}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.visits.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.visits.color',value:'#3c75a6'});
            pane.chartMap({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'region',geoJSON:'^.geography.territories',mapValueField:'visits',mapLabelField:'region'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Territory',doc:'Matched to GeoJSON properties.name; one row per territory.'},
        {name:'mapValueField',parameter:'mapValueField',count:1,required:true,dtype:'numeric',caption:'Map measure',doc:'The value that colours each territory.'},
        {name:'mapLabelField',parameter:'mapLabelField',count:1,required:false,dtype:null,caption:'Map label',doc:'Text or number shown on each territory.'}
    ]};
