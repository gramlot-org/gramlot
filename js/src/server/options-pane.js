import {Bag} from '@genrojs/bag';

/** Native navigation and retained editors share a single relative selection. */
export class OptionsPane {
    #sections = new Bag();
    #stack;
    #pane;

    constructor(parent, {datapath, title, height = '100%'}) {
        if (typeof datapath !== 'string' || !datapath.trim()) throw new TypeError('OptionsPane requires a datapath');
        if (typeof title !== 'string' || !title.trim()) throw new TypeError('OptionsPane requires a title');
        const pane = this.#pane = parent.div({datapath, class:'gramlot-options-pane', height});
        pane.dataSetter({destination_path:'.sections', value:this.#sections});
        const layout = pane.div({class:'gramlot-options-layout'});
        layout.nav({aria_label:title}).tree({storepath:'.sections', labelAttribute:'caption',
            hideValues:true, selectedPath:'^.selectedPath', height:'100%'});
        this.#stack = layout.stackContainer({selectedPage:'^.selectedPath', height:'100%', min_width:0});
    }

    section(path, title) {
        if (typeof title !== 'string' || !title.trim()) throw new TypeError('A section requires a title');
        if (typeof path !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/.test(path)) {
            throw new TypeError('Invalid section path');
        }
        const parent = path.substring(0, path.lastIndexOf('.'));
        if (parent && !this.#sections.getNode(parent)) throw new Error('Declare the parent section first');
        if (this.#sections.getNode(path)) throw new Error('Duplicate section path');
        if (!this.#sections.length) this.#pane.dataSetter({destination_path:'.selectedPath', value:path});
        this.#sections.setItem(path, null, {caption:title});
        return this.#stack.contentPane({pageName:path, title, aria_label:title, role:'region', overflow:'auto'});
    }
}
