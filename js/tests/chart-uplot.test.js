import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {BagCollectionStore} from '../src/stores/bag-collection-store.js';
import {BagCollectionView} from '../src/stores/bag-collection-view.js';
import {chartContext} from '../src/components/chart-renderer.js';
import {chartCapabilities,requireChartCapability} from '../src/components/chart-engines/index.js';
import {UPlotAdapter} from '../src/components/chart-engines/uplot.js';

test('uPlot advertises its Cartesian types',()=>{
    assert.deepEqual(chartCapabilities(UPlotAdapter),['line','bar','area','scatter']);
    assert.throws(()=>requireChartCapability('uplot','pie'),/uPlot does not support pie/);
});
for(const mode of ['attributes','values'])test(`uPlot preserves data and rejects unsupported X domains without rewriting: ${mode}`,()=>{
    const root=new Bag(),rows=new Bag();root.setItem('rows',rows);root.setBackref();
    const put=(key,values)=>rows.setItem(key,mode==='values'?new Bag(values):null,mode==='attributes'?values:{});
    put('a',{x:1,date:new Date('2026-01-01'),label:'Alpha',signal:-4,units:10});
    put('b',{x:2,date:new Date('2026-01-02'),label:'Beta',signal:6,units:20});
    const view=new BagCollectionView(new BagCollectionStore(root,'rows',mode));view.connect();
    const config=new Bag({engine:'uplot',chartType:'line',captionField:'x',valueFields:'signal,units'});
    const options=new Bag({signal:new Bag({axis:'left',color:'#123456'}),units:new Bag({axis:'right',color:'#654321'})});
    const adapter=new UPlotAdapter(null),make=()=>adapter.validate(chartContext(view,config,options));
    try {
        const before=rows.toTytx(),settings=options.toTytx();
        assert.deepEqual(make().data,[[1,2],[-4,6],[10,20]]);
        assert.deepEqual(make().settings,[{axis:'left',color:'#123456'},{axis:'right',color:'#654321'}]);
        config.setItem('captionField','date');
        assert.equal(make().time,true);assert.deepEqual(make().data[0],[1767225600,1767312000]);
        assert.equal(rows.toTytx(),before);assert.equal(options.toTytx(),settings);
        config.setItem('captionField','label');assert.deepEqual(make().labels,['Alpha','Beta']);
        assert.equal(config.getItem('captionField'),'label');
        config.setItem('captionField','x');
        view.sort('x:d');assert.throws(make,/ascending/);view.sort('');
        put('c',{x:2,signal:7,units:30});assert.throws(make,/distinct/);rows.popNode('c');
        view.applyFilter({value:'^Beta',columns:['label'],dtype:'T',locale:'en-GB'});
        assert.deepEqual(make().data,[[2],[6],[20]]);
        config.setItem('valueFields','');assert.throws(make,/needs at least one measure/);
    } finally {view.disconnect();}
});

function fixture(type='line') {
    const rows=[{x:1,z:3,label:'A',a:3,b:2},{x:2,z:4,label:'B',a:4,b:1}];
    const view={getRows:()=>rows,value:(row,field)=>row[field]};
    const config=new Bag({engine:'uplot',chartType:type,captionField:'x',valueFields:'a,b'});
    const options=new Bag({a:new Bag({axis:'left',color:'#ff0000'}),b:new Bag({axis:'left',color:'#008800'})});
    const engineOptions=new Bag(),adapter=new UPlotAdapter(null);
    const make=()=>adapter.validate({...chartContext(view,config,options),engineOptions});
    return {rows,config,options,engineOptions,make};
}

test('uPlot grouped bars preserve category order and use the smallest interval',()=>{
    const {rows,config,make}=fixture('bar');
    rows.push({x:5,label:'C',a:1,b:0});
    assert.equal(make().step,1);
    config.setItem('captionField','label');
    assert.deepEqual(make().data,[[0,1,2],[3,4,1],[2,1,0]]);
    rows[2].label='A';
    assert.throws(make,/distinct/);
});

test('uPlot styles, bands, gaps and cursors are projected without mutating Data',()=>{
    const {rows,options,engineOptions,make}=fixture('area');
    rows[1].a=null;
    options.setItem('a.path','stepped');options.setItem('a.dash',[4,2]);options.setItem('b.path','spline');
    options.setItem('b.points',true);options.setItem('b.size',8);
    engineOptions.setItem('bands.range',new Bag({upper:'a',lower:'b',fill:'#123456'}));
    engineOptions.setItem('syncKey','shared');engineOptions.setItem('focusProximity',12);
    const before=options.toTytx(),figure=make();
    assert.deepEqual(figure.data[1],[3,null]);assert.equal(figure.styles[0].path,'stepped');
    assert.deepEqual(figure.styles[0].dash,[4,2]);assert.equal(figure.styles[1].size,8);
    assert.equal(figure.styles[1].path,'spline');assert.equal(figure.styles[1].points,true);
    assert.deepEqual(figure.bands,[{series:[1,2],fill:'#123456'}]);
    assert.equal(figure.syncKey,'shared');assert.equal(figure.focus,12);
    assert.equal(options.toTytx(),before);
    options.setItem('b.axis','right');assert.throws(make,/one axis/);
    options.setItem('b.axis','left');options.setItem('a.path','unknown');assert.throws(make,/line path/);
    rows[1].a=Infinity;assert.throws(make,/finite numeric/);
});

test('scatter keeps unordered independent X columns, lines require order',()=>{
    const {rows,config,engineOptions,make}=fixture('scatter');
    engineOptions.setItem('xFields.b','z');rows[0].z=5;
    assert.deepEqual(make().data,[null,[[1,2],[3,4]],[[5,4],[2,1]]]);
    config.setItem('chartType','line');assert.throws(make,/ascending/);
    rows[0].z=3;assert.equal(make().faceted,true);
    config.setItem('chartType','bar');assert.throws(make,/Independent X/);
});

test('log scales, time zones and ordinal positions check their inputs',()=>{
    const {rows,engineOptions,make}=fixture();
    engineOptions.setItem('leftScale','log');assert.equal(make().leftScale,'log');
    rows[0].a=0;assert.throws(make,/positive/);rows[0].a=2;
    engineOptions.setItem('timeZone','Europe/Rome');assert.equal(make().timeZone,'Europe/Rome');
    engineOptions.setItem('timeZone','bad/zone');assert.throws(make,RangeError);
    engineOptions.popNode('timeZone');engineOptions.setItem('xScale','ordinal');rows[0].x=12;
    assert.deepEqual(make().labels,[12,2]);assert.deepEqual(make().data[0],[0,1]);
    engineOptions.setItem('xScale','log');rows[0].x=-1;assert.throws(make,/positive/);
});
