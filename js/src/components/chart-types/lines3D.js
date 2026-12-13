import {Bag} from '@genrojs/bag';

/** Engine-independent 3d paths configuration. */
export default {id:'lines3D',label:'3D paths',controls:['geoJSON'],threeD:true,
    doc:'Draws paths of coordinates on a 3D map.',
    example:{
        title: "Draw survey geometry",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{name:'Survey A',coordinates:[[0,0,0],[1,1,1]],count:8}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.count.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.count.color',value:'#3c75a6'});
            pane.chartLines3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'name',geometryField:'coordinates',geoJSON:'^.geography.territories',measures:'count'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Path',doc:'The name of each path.'},
        {name:'geometryField',parameter:'geometryField',count:1,required:true,dtype:null,caption:'Coordinates',doc:'A list of at least two longitude/latitude/altitude coordinates per row.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one set of paths; values must not be negative.'}
    ]};
