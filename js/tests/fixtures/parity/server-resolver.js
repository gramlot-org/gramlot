// Parity page (issue #290): a server resolver in a data answer. The Python page server-resolver.py is the same page.
// Both files give the same page module name (pageModuleName), so the two resolver payloads are the same.
import {fileURLToPath} from 'node:url';
import {Bag, BagResolver, registerResolver} from '@genrojs/bag';
import {Page as BasePage} from '@gramlot/gramlot/page';
import {pageModuleName} from '@gramlot/gramlot/server';

/** A level with its depth and the resolver of the next level. */
class LevelResolver extends BagResolver {
    static classKwargs = {cacheTime: 0, readOnly: true, depth: 0};

    load({depth}) {
        const level = new Bag();
        level.setItem('depth', depth);
        level.setItem('next', new LevelResolver({depth: depth + 1}));
        return level;
    }
}
registerResolver(LevelResolver, {
    module: pageModuleName(fileURLToPath(import.meta.url)), name: 'LevelResolver',
    encode: () => ({}),
    decode: ({kwargs}) => new LevelResolver({depth: kwargs.depth}),
});

export class Page extends BasePage {
    static title = 'Parity server resolver';

    main(root) {
        root.div('levels', {id: 'levels'});
    }

    levels() {
        const root = new Bag();
        root.setItem('level', new LevelResolver({depth: 1}));
        return root;
    }
}
Page.registerEndpoint('levels');
