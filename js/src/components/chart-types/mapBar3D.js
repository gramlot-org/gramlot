import {Bag} from '@genrojs/bag';

/** Columns at territory display anchors; each selected measure has its own color. */
export default {id:'mapBar3D',label:'3D bars on map',controls:['geoJSON','mapBarScale'],threeD:true,
    doc:'Raises 3D columns on the territories of a GeoJSON map.',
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
            pane.chartMapBar3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'region',geoJSON:'^.geography.territories',measures:'visits'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Territory',doc:'Matched to GeoJSON properties.name; one row per territory.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one column per territory; values must not be negative.'}
    ]};
