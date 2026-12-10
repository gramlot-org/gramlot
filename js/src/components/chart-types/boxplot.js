/** Engine-independent boxplot configuration: five measures read in the order min, q1, median, q3, max. */
export default {id:'boxplot',label:'Boxplot',controls:[],threeD:false,domains:false,
    doc:'Shows the spread of each group with five statistics: minimum, quartiles, median and maximum.',
    example:{
        title: "Compare distributions by group",
        build(pane) {
            const records = [{group:'A',min:2,q1:4,median:6,q3:7,max:11},{group:'B',min:1,q1:3,median:5,q3:8,max:10}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            for (const [field,color] of [['min','#3c75a6'], ['q1','#a85a40'], ['median','#4f856e'], ['q3','#8d65a2'], ['max','#866628']]) {
                pane.dataSetter({destination_path:'.series.'+field+'.axis',value:'left'});
                pane.dataSetter({destination_path:'.series.'+field+'.color',value:color});
            }
            pane.chartBoxplot({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'group',min:'min',q1:'q1',median:'median',q3:'q3',max:'max'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Group',doc:'One box per row.'},
        {name:'min',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Minimum',doc:'The lowest value.'},
        {name:'q1',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'First quartile',doc:'The value below which a quarter of the data falls.'},
        {name:'median',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Median',doc:'The middle value.'},
        {name:'q3',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Third quartile',doc:'The value below which three quarters of the data fall.'},
        {name:'max',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Maximum',doc:'The highest value.'}
    ]};
