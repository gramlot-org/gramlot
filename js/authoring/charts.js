import {Bag} from '@genrojs/bag';

export default {
    chartFields: {examples: [{
        title: "Choose fields in chart settings",
        build(pane) {
            const records = [{week:'Week 1',visits:32,orders:7}, {week:'Week 2',visits:48,orders:11}, {week:'Week 3',visits:41,orders:9}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.settings.chartType',value:'bar'});
            pane.dataSetter({destination_path:'.settings.captionField',value:'week'});
            pane.dataSetter({destination_path:'.settings.drawer',value:true});
            pane.dataSetter({destination_path:'.settings.seriesOptions.visits.selected',value:true});
            pane.chartPane({storepath:'.rows',rowMode:'values',configpath:'.settings',height:'300px'});
        }
    }]},
    gauge: {examples: [{
        title: "Adjust a dial",
        build(pane) {
            pane.horizontalSlider({value:'^.level', default:65, min:0,max:100,lbl:'Level'});
            pane.gauge('^.level',{caption:'Capacity',min:0,max:100,mask:'{}%',height:'200px'});
        }
    }]},
    chartGeoJSON: {examples: [{
        title: "Open a local GeoJSON map",
        build(pane) {
            pane.chartGeoJSON({value:'^.territories'});
        }
    }]},
    chartPane: {examples: [{
        title: "Configure a weekly chart",
        build(pane) {
            const records = [{week:'Week 1',visits:32,orders:7}, {week:'Week 2',visits:48,orders:11}, {week:'Week 3',visits:41,orders:9}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.settings.chartType',value:'bar'});
            pane.dataSetter({destination_path:'.settings.captionField',value:'week'});
            pane.dataSetter({destination_path:'.settings.seriesOptions.visits.selected',value:true});
            pane.chartPane({storepath:'.rows',rowMode:'values',configpath:'.settings',height:'300px'});
        }
    }]},
    chartTimeline: {examples: [{
        title: "Explore monthly snapshots",
        build(pane) {
            const records = [{day:new Date('2026-01-15T12:00:00Z'),region:'West',visits:12},{day:new Date('2026-02-15T12:00:00Z'),region:'West',visits:17}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.settings.chartType',value:'bar'});
            pane.dataSetter({destination_path:'.settings.captionField',value:'region'});
            pane.dataSetter({destination_path:'.settings.timeField',value:'day'});
            pane.dataSetter({destination_path:'.settings.timeUnit',value:'month'});
            pane.dataSetter({destination_path:'.settings.seriesOptions.visits.selected',value:true});
            pane.chartPane({storepath:'.rows',rowMode:'values',configpath:'.settings',height:'300px'});
        }
    }]},
    chartView: {examples: [{
        title: "Plot weekly visits",
        build(pane) {
            const records = [{week:'Week 1',visits:32,orders:7}, {week:'Week 2',visits:48,orders:11}, {week:'Week 3',visits:41,orders:9}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.visits.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.visits.color',value:'#3c75a6'});
            pane.chartView({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',chartType:'line',captionField:'week',valueFields:'visits'});
        }
    }]},
    chartArea: {doc: "Shows how values change along an ordered category, filling the area under each line. chartView with chartType 'area'.", examples: [{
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
            pane.chartArea({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartBar: {doc: "Compares values across categories with vertical bars. chartView with chartType 'bar'.", examples: [{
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
            pane.chartBar({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartBar3D: {doc: "Shows a value for each pair of two dimensions as 3D columns. chartView with chartType 'bar3D'.", examples: [{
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
            pane.chartBar3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'x',secondCaptionField:'y',measures:'depth'});
        }
    }]},
    chartBoxplot: {doc: "Shows the spread of each group with five statistics: minimum, quartiles, median and maximum. chartView with chartType 'boxplot'.", examples: [{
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
    }]},
    chartCandlestick: {doc: "Shows the open, high, low and close of each period, as used for prices. chartView with chartType 'candlestick'.", examples: [{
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
    }]},
    chartDonut: {doc: "Shows the share of each category in a total, as a ring. chartView with chartType 'donut'.", examples: [{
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
            pane.chartDonut({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'session',measure:'attendees'});
        }
    }]},
    chartFunnel: {doc: "Shows how a quantity shrinks through ordered stages. chartView with chartType 'funnel'.", examples: [{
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
    }]},
    chartHeatmap: {doc: "Colours each cell of a grid of two categories by one measure. chartView with chartType 'heatmap'.", examples: [{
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
    }]},
    chartHorizontalBar: {doc: "Compares values across categories with horizontal bars; suited to long category names. chartView with chartType 'horizontalBar'.", examples: [{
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
            pane.chartHorizontalBar({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartLine: {doc: "Shows how values change along an ordered category, such as time. chartView with chartType 'line'.", examples: [{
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
    }]},
    chartLine3D: {doc: "Shows values along two dimensions as lines in 3D space. chartView with chartType 'line3D'.", examples: [{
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
    }]},
    chartLines3D: {doc: "Draws paths of coordinates on a 3D map. chartView with chartType 'lines3D'.", examples: [{
        title: "Draw survey geometry",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{name:'Survey A',coordinates:[[0,0,0],[1,1,1]],count:8}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.count.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.count.color',value:'#3c75a6'});
            pane.chartLines3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'name',geometryField:'coordinates',geoJSON:'^.geography.territories',measures:'count'});
        }
    }]},
    chartMap: {doc: "Colours each territory of a GeoJSON map by one measure. chartView with chartType 'map'.", examples: [{
        title: "Compare two local territories",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{region:'West',visits:18},{region:'East',visits:29}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.visits.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.visits.color',value:'#3c75a6'});
            pane.chartMap({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'region',geoJSON:'^.geography.territories',mapValueField:'visits',mapLabelField:'region'});
        }
    }]},
    chartMap3D: {doc: "Draws the territories of a GeoJSON map in 3D, one map per measure. chartView with chartType 'map3D'.", examples: [{
        title: "Compare two local territories",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{region:'West',visits:18},{region:'East',visits:29}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.visits.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.visits.color',value:'#3c75a6'});
            pane.chartMap3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'region',geoJSON:'^.geography.territories',measures:'visits'});
        }
    }]},
    chartMapBar3D: {doc: "Raises 3D columns on the territories of a GeoJSON map. chartView with chartType 'mapBar3D'.", examples: [{
        title: "Compare two local territories",
        build(pane) {
            const territories = {type:'FeatureCollection',features:['West','East'].map((name,x)=>({
                type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]]]}
            }))};
            const geography = new Bag();
            geography.setItem('territories',territories);
            pane.dataSetter({destination_path:'.geography',value:geography});
            const records = [{region:'West',visits:18},{region:'East',visits:29}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.visits.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.visits.color',value:'#3c75a6'});
            pane.chartMapBar3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'region',geoJSON:'^.geography.territories',measures:'visits'});
        }
    }]},
    chartParallel: {doc: "Compares rows on several measures; each measure is a vertical axis, each row a line across them. chartView with chartType 'parallel'.", examples: [{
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
            pane.chartParallel({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartPie: {doc: "Shows the share of each category in a total. chartView with chartType 'pie'.", examples: [{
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
            pane.chartPie({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'session',measure:'attendees'});
        }
    }]},
    chartPolygons3D: {doc: "Draws polygons of coordinates as 3D shapes. chartView with chartType 'polygons3D'.", examples: [{
        title: "Draw survey geometry",
        build(pane) {
            const records = [{name:'Survey A',coordinates:[[[0,0],[1,0],[1,1],[0,1],[0,0]]],count:8}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.series.count.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.count.color',value:'#3c75a6'});
            pane.chartPolygons3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'name',geometryField:'coordinates',measures:'count'});
        }
    }]},
    chartRadar: {doc: "Compares items on several measures; each measure is an axis, each row a polygon. chartView with chartType 'radar'.", examples: [{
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
            pane.chartRadar({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartSankey: {doc: "Shows flows between nodes; the width of each link is its value. chartView with chartType 'sankey'.", examples: [{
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
    }]},
    chartScatter: {doc: "Shows each row as a point, to reveal relations and clusters. chartView with chartType 'scatter'.", examples: [{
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
    }]},
    chartScatter3D: {doc: "Shows each row as a point in 3D space. chartView with chartType 'scatter3D'.", examples: [{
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
            pane.chartScatter3D({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'x',secondCaptionField:'y',measures:'depth'});
        }
    }]},
    chartStackedArea: {doc: "Shows the parts of a total along an ordered category, with the areas stacked. chartView with chartType 'stackedArea'.", examples: [{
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
            pane.chartStackedArea({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'week',measures:'visits,orders'});
        }
    }]},
    chartStackedBar: {doc: "Shows the parts of a total for each category, with the measures stacked in one bar. chartView with chartType 'stackedBar'.", examples: [{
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
    }]},
    chartSunburst: {doc: "Shows a hierarchy as rings; the angle of each sector is the value. chartView with chartType 'sunburst'.", examples: [{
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
    }]},
    chartSurface: {doc: "Shows a measured surface over a grid of two numeric dimensions. chartView with chartType 'surface'.", examples: [{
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
            pane.chartSurface({seriesOptions:'^.series',storepath:'.rows',rowMode:'values',height:'230px',captionField:'x',secondCaptionField:'y',measures:'depth'});
        }
    }]},
    chartTreemap: {doc: "Shows a hierarchy as nested rectangles whose area is the value. chartView with chartType 'treemap'.", examples: [{
        title: "Explore a collection by shelf",
        build(pane) {
            pane.dataSetter({destination_path:'.shelves.fiction',value:null,caption:'Fiction'});
            for (const [key,label,books] of [['novels','Novels',28],['stories','Stories',15]]) {
                pane.dataSetter({destination_path:'.shelves.fiction.'+key,value:null,caption:label,books});
            }
            pane.dataSetter({destination_path:'.series.books.axis',value:'left'});
            pane.dataSetter({destination_path:'.series.books.color',value:'#3c75a6'});
            pane.chartTreemap({seriesOptions:'^.series',storepath:'.shelves',rowMode:'attributes',captionField:'caption',measure:'books',height:'230px'});
        }
    }]}
};
