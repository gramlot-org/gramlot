import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {loadingThemeScript} from '../src/page-loading.js';

function start({saved, group, owner, blocked = false}) {
    const dataset = {};
    const window = {document:{documentElement:{dataset}, currentScript:{dataset:{themeGroup:group}}}};
    const keys = [];
    runInNewContext(loadingThemeScript, {
        document:window.document, window, parent:owner ?? window, location:{pathname:'/app'},
        localStorage:{getItem(key) {
            keys.push(key);
            if (blocked) throw new Error('Storage disabled');
            return saved;
        }}
    });
    return {theme:dataset.gramlotLoadingTheme, keys};
}
test('#391: read only the mounted path or group and keep system mode for invalid storage', () => {
    for (const theme of ['light','dark','auto']) {
        const saved = JSON.stringify({style:{name:'Standard'},theme});
        const expected = theme === 'auto' ? undefined : theme;
        assert.deepEqual(start({saved}), {theme:expected,keys:['gramlot.index.theme:/app']});
        assert.deepEqual(start({saved,group:'shared'}), {theme:expected,keys:['gramlot.index.theme:group:shared']});
    }
    for (const saved of [null,'{','{}','{"theme":"dark"}','{"style":{"name":"Standard"},"theme":"other"}']) {
        assert.equal(start({saved}).theme, undefined);
    }
    assert.equal(start({blocked:true}).theme, undefined);
});
test('#391: frames only inherit an accessible parent scheme, including during startup', () => {
    for (const dataset of [{theme:'light'},{gramlotLoadingTheme:'dark'},{}]) {
        const owner = {document:{documentElement:{dataset}}};
        assert.deepEqual(start({owner}), {theme:dataset.theme ?? dataset.gramlotLoadingTheme,keys:[]});
    }
    assert.deepEqual(start({owner:{get document(){throw new Error('Cross origin');}}}), {theme:undefined,keys:[]});
});
