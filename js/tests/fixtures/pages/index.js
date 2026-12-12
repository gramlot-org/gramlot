import {Bag, BagResolver, registerResolver} from '@genrojs/bag';
import {Page as BasePage} from '../../../src/server/page.js';

/** The server resolver of the conformance check: a level with its depth and the resolver of the next level. */
class CheckResolver extends BagResolver {
    static classKwargs = {...BagResolver.classKwargs, readOnly: true, depth: 0};

    load({depth}) {
        const level = new Bag();
        level.setItem('depth', depth);
        level.setItem('next', new CheckResolver({depth: depth + 1}));
        return level;
    }
}
registerResolver(CheckResolver, {
    module: 'gramlot.conformance', name: 'CheckResolver',
    encode: resolver => ({kwargs: {depth: resolver._kw.depth}}),
    decode: ({kwargs}) => new CheckResolver({depth: kwargs.depth}),
});

export class Page extends BasePage {
    static title = 'Contract fixture';

    async main(root) {
        const panel = root.div('homer', {id: 'panel'});
        panel.span('bart', {id: 'child'});
        root.input(null, {value: 'marge', id: 'name'});
        root.p('<literal text>', {id: 'literal'});
    }
    check_fragment(root, {text = 'check'} = {}) { root.span(text); }
    check_fragment_auth(root) {
        root.span('check-public');
        root.div(null, {auth: 'admin'}).span('check-refused');
    }
    check_endpoint({value}) { return value; }
    check_endpoint_auth() { return 'allowed'; }
    check_endpoint_raise() { throw new Error('check'); }
    check_resolver() {
        const root = new Bag();
        root.setItem('level', new CheckResolver({depth: 1}));
        return root;
    }
}
Page.registerSource('check_fragment');
Page.registerSource('check_fragment_auth');
Page.registerEndpoint('check_endpoint');
Page.registerEndpoint('check_endpoint_auth', {auth: 'admin'});
Page.registerEndpoint('check_endpoint_raise');
Page.registerEndpoint('check_resolver');
