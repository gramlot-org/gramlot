/** Engine-independent sankey configuration: source, target and one measure as link value. */
export default {id:'sankey',label:'Sankey',controls:[],threeD:false,domains:false,
    doc:'Shows flows between nodes; the width of each link is its value.',
    example:{
        title: "Trace incoming material",
        build(pane) {
            const records = [{source:'Mill',target:'Depot',tons:20},{source:'Depot',target:'North',tons:8},{source:'Depot',target:'South',tons:12}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.tons.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.tons.color',value:'#3c75a6'});
            pane.chartSankey({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'source',secondCaptionField:'target',measure:'tons'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Source',doc:'The node a link starts from.'},
        {name:'secondCaptionField',parameter:'secondCaptionField',count:1,required:true,dtype:null,caption:'Target',doc:'The node a link ends at; it must differ from the source column, and links must not form a cycle.'},
        {name:'measure',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Measure',doc:'The width of each link; values must not be negative.'}
    ]};
