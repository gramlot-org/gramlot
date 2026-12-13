/** Engine-independent scatter configuration. */
export default {id:'scatter',label:'Scatter',controls:[],threeD:false,
    doc:'Shows each row as a point, to reveal relations and clusters.',
    example:{
        title: "Plot measurements by distance",
        build(pane) {
            const records = [{distance:1,depth:4},{distance:3,depth:9},{distance:5,depth:6}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.depth.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.depth.color',value:'#3c75a6'});
            pane.chartScatter({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'distance',measures:'depth'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Category',doc:'The horizontal position of each point.'},
        {name:'measures',parameter:'valueFields',count:'many',required:true,dtype:'numeric',caption:'Measures',doc:'Each measure is one series of points, at its height.'}
    ]};
