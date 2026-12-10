/** Engine-independent candlestick configuration: four measures read in the order open, high, low, close. */
export default {id:'candlestick',label:'Candlestick',controls:[],threeD:false,domains:false,
    doc:'Shows the open, high, low and close of each period, as used for prices.',
    example:{
        title: "Inspect daily opening and closing values",
        build(pane) {
            const records = [{day:'Mon',open:8,high:12,low:7,close:10},{day:'Tue',open:10,high:13,low:9,close:11}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            for (const [field,color] of [['open','#3c75a6'], ['high','#a85a40'], ['low','#4f856e'], ['close','#8d65a2']]) {
                pane.dataSetter({destination_path:'.series.'+field+'.axis',value:'left'});
                pane.dataSetter({destination_path:'.series.'+field+'.color',value:color});
            }
            pane.chartCandlestick({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'day',open:'open',high:'high',low:'low',close:'close'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Period',doc:'One candle per row, in row order.'},
        {name:'open',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Open',doc:'The value at the start of the period.'},
        {name:'high',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'High',doc:'The highest value of the period.'},
        {name:'low',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Low',doc:'The lowest value of the period.'},
        {name:'close',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Close',doc:'The value at the end of the period.'}
    ]};
