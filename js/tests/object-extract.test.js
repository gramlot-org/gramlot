// objectExtract: the attribute families of legacy `objectExtract` (`gnrlang.js:709`).
import test from 'node:test';
import assert from 'node:assert/strict';
import {objectExtract} from '../src/index.js';

test('a prefix family leaves the object, named without the prefix', () => {
    const attrs = {palette_width: '300px', palette_title: 'Colors', label: 'x'};
    assert.deepEqual(objectExtract(attrs, 'palette_*'), {width: '300px', title: 'Colors'});
    assert.deepEqual(attrs, {label: 'x'});
});

test('pop false keeps the entries, slice false keeps the prefix', () => {
    const attrs = {validate_notnull: true, value: 1};
    assert.deepEqual(objectExtract(attrs, 'validate_*', {pop: false, slice: false}), {validate_notnull: true});
    assert.deepEqual(attrs, {validate_notnull: true, value: 1});
});

test('a list of names takes the names present', () => {
    const attrs = {width: 1, height: 2, color: 'red'};
    assert.deepEqual(objectExtract(attrs, 'width, depth,height'), {width: 1, height: 2});
    assert.deepEqual(attrs, {color: 'red'});
});
