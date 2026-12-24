import test from 'node:test';
import assert from 'node:assert/strict';
import {createDecimal} from '@genrojs/tytx';
import {Bag} from '@genrojs/bag';
import {rangeCondition,parseArithmetic} from '../src/components/grid-formulas.js';
import {declaredRanges} from '../src/components/grid-presentation.js';
import {GridStructure} from '../src/components/grid-structure.js';

const fields=new Set(['qty','category','price']);
const predicate=condition=>rangeCondition(condition,fields,'qty');
test('Easy ranges use the cell value, other row fields and short circuit',()=>{
    const match=predicate("value > 100 && category == 'clothing'");
    const row={qty:101,category:'clothing'};
    assert.equal(match(k=>row[k]),true);
    row.qty=100;
    assert.equal(match(k=>row[k]),false);
    assert.equal(predicate('value < 10')(()=>null),false);
    assert.equal(predicate('value > 0 || price > 0')(k=>{assert.equal(k,'qty');return 2;}),true);
});
test('Easy range comparisons preserve Decimal arithmetic',()=>{
    const row={qty:createDecimal('0.2'),price:createDecimal('0.1')};
    assert.equal(predicate('(qty + price) == 0.3')(k=>row[k]),true);
    assert.equal(predicate('value <= 0.19')(k=>row[k]),false);
});
test('Easy rules reject calls, property access, assignments, unknown fields and incomplete expressions',()=>{
    for (const text of ['foo()', 'value.text','value = 1','other > 3','value >','']) assert.throws(()=>predicate(text));
    assert.throws(()=>parseArithmetic('value > 1'));
    assert.throws(()=>predicate('!'.repeat(300)+'value'));
});
test('Generated styles are scoped to one column and limited to Easy values',()=>{
    const cells=new Bag();
    cells.setItem('c',null,{tag:'cell',field:'qty',dtype:'L'});
    const rule=new Bag({condition:'value > 5',color:'#123456',bold:true});
    const ranges=new Bag({qty:new Bag({r_0:rule})});
    const struct=new Bag({info:new Bag({ranges,columnsets:new Bag()}),view_0:new Bag({rows_0:cells})});
    const model=new GridStructure(struct);
    assert.equal(model.ranges[0].matches(()=>6),true);
    assert.equal(model.ranges[0].css,'tbody tr.range_easy_0 td[data-field="qty"]{color:#123456;font-weight:bold}');
    rule.setItem('color','red;display:none');
    assert.throws(()=>new GridStructure(struct),/color/);
});

test('named rules match whole names, preserve RGBA and reject malformed declarations',()=>{
    const rules=declaredRanges({
        range_low_color:'red',range_low:'value<1',
        range_low_stock_condition:'qty<5',range_low_stock_background:'rgba(255,107,107,0.3)'
    });
    assert.deepEqual(rules.keys(),['low','low_stock']);
    assert.equal(rules.getItem('low.color'),'red');
    assert.equal(rules.getItem('low_stock.background'),'rgba(255,107,107,0.3)');
    assert.throws(()=>declaredRanges({range_low:'value<1',range_low_condition:'value<2'}),/Duplicate/);
    assert.throws(()=>declaredRanges({range_low_stock:'value<1'}),/Unknown/);
    assert.throws(()=>declaredRanges({range_low:'value<1',range_low_handler:'run()'}),/Unknown/);
});
