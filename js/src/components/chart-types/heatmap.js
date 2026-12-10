/** Engine-independent heatmap configuration: two categories and one measure as cell color. */
export default {id:'heatmap',label:'Heatmap',controls:[],threeD:false,domains:false,
    doc:'Colours each cell of a grid of two categories by one measure.',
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
            pane.chartHeatmap({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'x',secondCaptionField:'y',measure:'depth'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'X category',doc:'The columns of the grid.'},
        {name:'secondCaptionField',parameter:'secondCaptionField',count:1,required:true,dtype:null,caption:'Y category',doc:'The rows of the grid; it must differ from the X category.'},
        {name:'measure',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Measure',doc:'The colour of each cell; one row per pair of categories.'}
    ]};
