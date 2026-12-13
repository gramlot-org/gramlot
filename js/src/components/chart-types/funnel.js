/** Engine-independent funnel configuration: stages of one measure. */
export default {id:'funnel',label:'Funnel',controls:[],threeD:false,domains:false,
    doc:'Shows how a quantity shrinks through ordered stages.',
    example:{
        title: "Compare attendance by session",
        build(pane) {
            const records = [{session:'Morning',attendees:38},{session:'Afternoon',attendees:26},{session:'Evening',attendees:17}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.attendees.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.attendees.color',value:'#3c75a6'});
            pane.chartFunnel({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'session',measure:'attendees'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Stage',doc:'One stage per row, in row order.'},
        {name:'measure',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Measure',doc:'The quantity at each stage; values must not be negative.'}
    ]};
