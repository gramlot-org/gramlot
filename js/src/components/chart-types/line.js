/** Engine-independent lines configuration. */
export default {id:'line',label:'Lines',controls:[],threeD:false,
    doc:'Shows how values change along an ordered category, such as time.',
    example:{
        title: "Compare weekly activity",
        build(pane) {
            const records = [{week:'Week 1',visits:32,orders:7}, {week:'Week 2',visits:48,orders:11}, {week:'Week 3',visits:41,orders:9}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            for (const [field,color] of [['visits','#3c75a6'], ['orders','#a85a40']]) {
                pane.dataSetter({destination_path:'.series.'+field+'.axis',value:'left'});
                pane.dataSetter({destination_path:'.series.'+field+'.color',value:color});
            }
            pane.chartLine({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Category',doc:'The horizontal axis, in row order or time order.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one series, drawn with its own colour.'}
    ]};
