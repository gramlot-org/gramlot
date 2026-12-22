import assert from 'node:assert/strict';
import test from 'node:test';
import {Bag, GramlotBuilder, IndexPage, MultiFramePage, OptionsPane, SettingsPane} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import tree from '../src/components/tree.js';
import layout from '../src/components/layout.js';

class Plain extends IndexPage { static navigation = new Bag(); }
class Frames extends MultiFramePage { static menubar = '*,settings'; }
class Custom extends Frames {
    settings(options) {
        this.editor = options;
        options.section('network', 'Network').p('Network preferences');
        options.section('network.proxy', 'Proxy').textbox({value:'^.proxy'});
    }
}
function build(page) {
    const builder = new GramlotBuilder(null, {page, collections:[layout,tree,inputs]});
    page.main(builder.root);
    return builder.source;
}
function* nodes(source) {
    for (const node of source.getNodes()) {
        yield node;
        if (node.value instanceof Bag) yield* nodes(node.value);
    }
}
for (const [Page, prefix] of [[Plain,[]], [Frames,['tabs']], [Custom,['network','network.proxy','tabs']]]) {
    const paths = [...prefix, 'appearance.theme', 'appearance.style', 'appearance.widgets'];
    test(Page.name + ' has one inherited Appearance at the end', () => {
        const app = new Page();
        const rows = [...nodes(build(app))].map(node => node.getAttr());
        assert.deepEqual(rows.filter(r => r.pageName).map(r => r.pageName), paths);
        assert.deepEqual(rows.filter(r => r.destination_path === '.selectedPath').map(r => r.value), [paths[0]]);
        assert.equal(rows.filter(r => r.destination_path === '.sections').length, 1);
        const fields = rows.map(r => r.value).filter(value => ['^.theme','^.brightness','^.tint','^.focusRing'].includes(value));
        assert.deepEqual(fields,['^.theme','^.brightness','^.tint','^.focusRing']);
        for (const name of ['theme','density','widget-position']) {
            assert.equal(rows.filter(r => r.id === Page.shellId + '-' + name).length, 1);
        }
        if (Page === Custom) {
            assert.ok(app.editor instanceof SettingsPane && app.editor instanceof OptionsPane);
            assert.throws(() => app.editor.section('more','More'), /settings hook/);
        }
    });
}
test('an application cannot register the inherited branches', () => {
    for (const [path,title] of [['appearance','Mine'],['appearance.more','More'],['other','Appearance'],['tabs','Tabs']]) {
        class Invalid extends Frames {
            settings(options) { options.section(path, title); }
        }
        assert.throws(() => build(new Invalid()), /Appearance|Duplicate/);
    }
});
