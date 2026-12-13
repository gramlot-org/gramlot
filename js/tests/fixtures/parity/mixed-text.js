// Parity page (issue #290): mixed text, nested elements and typed attributes and a remote Source fragment, no void element. The Python page
// mixed-text.py is the same page.
import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    static title = 'Parity mixed text';

    main(root) {
        const box = root.div({id: 'box', data_count: 3, data_ratio: 2.5, data_flag: true});
        box.dataSetter({destination_path: 'family.born', value: new Date(Date.UTC(1956, 2, 19))});
        const greeting = box.p('Hello ', {id: 'greeting'});
        greeting.b('world');
        greeting.span(' and more', {data_role: 'tail'});
        const items = box.ul({id: 'items'});
        ['homer', 'marge', 'lisa'].forEach((name, index) => items.li(name, {data_index: index}));
        box.div('^.name', {datapath: 'family', id: 'bound'});
        box.div({id: 'remote'}).remote('details', {name: 'bart'});
    }

    details(root, {name = 'nobody'} = {}) {
        const note = root.p('Child ', {id: 'details'});
        note.em(name);
        note.span(' of the family', {data_size: 2});
    }
}
Page.registerSource('details');
