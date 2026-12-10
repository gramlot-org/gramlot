/** Engine-independent sunburst configuration: nested Bag, one measure carried by the leaves. */
export default {id:'sunburst',label:'Sunburst',controls:[],threeD:false,domains:false,
    doc:'Shows a hierarchy as rings; the angle of each sector is the value.',
    example:{
        title: "Explore a collection by shelf",
        build(pane) {
            pane.dataSetter({destination_path:'.shelves.fiction',value:null,caption:'Fiction'});
            for (const [key,label,books] of [['novels','Novels',28],['stories','Stories',15]]) {
                pane.dataSetter({destination_path:'.shelves.fiction.'+key,value:null,caption:label,books});
            }
            pane.dataSetter({destination_path:'.series.books.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.books.color',value:'#3c75a6'});
            pane.chartSunburst({seriesOptions:'^.series',storepath:'.shelves',rowMode:'attributes',captionField:'caption',measure:'books',height:'230px'});
        }
    },
    syntax:[
        {name:'captionField',parameter:'captionField',count:1,required:true,dtype:null,caption:'Label',doc:'The attribute that names each node of the nested Bag.'},
        {name:'measure',parameter:'valueFields',count:1,required:true,dtype:'numeric',caption:'Measure',doc:'Carried by the leaves; a parent is the sum of its children. Values must not be negative.'}
    ]};
