/** Engine-independent 3d polygons configuration. */
export default {id:'polygons3D',label:'3D polygons',controls:[],threeD:true,
    doc:'Draws polygons of coordinates as 3D shapes.',
    example:{
        title: "Draw survey geometry",
        build(pane) {
            const records = [{name:'Survey A',coordinates:[[[0,0],[1,0],[1,1],[0,1],[0,0]]],count:8}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.count.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.count.color',value:'#3c75a6'});
            pane.chartPolygons3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'name',geometryField:'coordinates',measures:'count'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Polygon',doc:'The unique name of each polygon.'},
        {name:'geometryField',parameter:'geometryField',count:1,required:true,dtype:null,caption:'Coordinates',doc:'Closed coordinate rings per row, including any holes.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one set of polygons; values must not be negative.'}
    ]};
