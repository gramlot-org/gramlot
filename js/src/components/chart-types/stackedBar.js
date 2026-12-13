/** Engine-independent stacked bars configuration. */
export default {id:'stackedBar',label:'Stacked bars',controls:[],threeD:false,
    doc:'Shows the parts of a total for each category, with the measures stacked in one bar.',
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
            pane.chartStackedBar({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Category',doc:'One bar per value of this column.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one segment of the bar.'}
    ]};
