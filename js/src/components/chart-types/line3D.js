/** Engine-independent 3d lines configuration. */
export default {id:'line3D',label:'3D lines',controls:[],threeD:true,
    doc:'Shows values along two dimensions as lines in 3D space.',
    example:{
        title: "Compare readings at four coordinates",
        build(pane) {
            const records = [{x:0,y:0,depth:2},{x:1,y:0,depth:5},{x:0,y:1,depth:6},{x:1,y:1,depth:3}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.depth.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.depth.color',value:'#3c75a6'});
            pane.chartLine3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'x',secondCaptionField:'y',measures:'depth'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'First dimension',doc:'The first axis.'},
        {name:'secondCaptionField',parameter:'secondCaptionField',count:1,required:true,dtype:null,caption:'Second dimension',doc:'The second axis; it must differ from the first.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one series of heights on the grid of the two dimensions.'}
    ]};
