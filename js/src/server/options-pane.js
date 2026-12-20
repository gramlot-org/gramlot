import {Bag} from '@genrojs/bag';
import {searchField} from '../search-field.js';

/** Native navigation and retained editors share a single relative selection. */
export class OptionsPane {
    #sections = new Bag();
    #stack;
    #pane;
    #hasEditor = false;

    #toolbar;

    constructor(parent, {datapath, title, height = '100%', toolbar = false,
                         searchLabel = 'Search', clearLabel = 'Clear search'}) {
        if (typeof toolbar !== 'boolean') throw new TypeError('toolbar must be a boolean');
        this.#toolbar = toolbar;
        if (typeof datapath !== 'string' || !datapath.trim()) throw new TypeError('OptionsPane requires a datapath');
        if (typeof title !== 'string' || !title.trim()) throw new TypeError('OptionsPane requires a title');
        const pane = this.#pane = parent.div({datapath, class:'gramlot-options-pane', height});
        pane.dataSetter({destination_path:'.sections', value:this.#sections});
        const layout = pane.borderContainer({class:'gramlot-options-layout', height:'100%'});
        const left = layout.contentPane({region:'left', width:'min(32%, 14rem)', splitter:true, minSize:128});
        const navigation = left.nav({aria_label:title, height:'100%'});
        const search = {};
        if (toolbar) {
            navigation.setAttr({class:'gramlot-options-column'});
            const bar = navigation.div({role:'toolbar', aria_label:searchLabel, class:'gramlot-options-toolbar'});
            searchField(bar, '^.sectionSearch', searchLabel, {clearLabel});
            search.searchText = '^.sectionSearch';
        }
        navigation.tree({...search, storepath:'.sections', labelAttribute:'caption',
            hideValues:true, selectedPath:'^.selectedPath', height:'100%'});
        const center = layout.contentPane({region:'center', minSize:240});
        this.#stack = center.stackContainer({selectedPage:'^.selectedPath', height:'100%', min_width:0});
    }

    _group(path, title) {
        this.#sections.setItem(path, new Bag(), {caption:title, navigation:true});
    }

    section(path, title, {tools} = {}) {
        if (tools !== undefined && !this.#toolbar) throw new Error('Section tools require toolbar:true');
        if (typeof title !== 'string' || !title.trim()) throw new TypeError('A section requires a title');
        if (typeof path !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/.test(path)) {
            throw new TypeError('Invalid section path');
        }
        const parent = path.substring(0, path.lastIndexOf('.'));
        if (parent && !this.#sections.getNode(parent)) throw new Error('Declare the parent section first');
        if (this.#sections.getNode(path)) throw new Error('Duplicate section path');
        if (!this.#hasEditor) {
            this.#hasEditor = true;
            this.#pane.dataSetter({destination_path:'.selectedPath', value:path});
        }
        this.#sections.setItem(path, null, {caption:title});
        const page = this.#stack.contentPane({pageName:path, title, aria_label:title, role:'region',
            overflow:this.#toolbar ? 'hidden' : 'auto'});
        if (!this.#toolbar) return page;
        const column = page.div({class:'gramlot-options-column'});
        const bar = column.menu({presentation:'bar', aria_label:title, class:'gramlot-options-toolbar'});
        bar.menuline({group:true, min_width:0}).strong(title, {class:'gramlot-options-title'});
        bar.spacer({flex:1});
        if (tools !== undefined) tools(bar);
        return column.contentPane({overflow:'auto', class:'gramlot-options-body'});
    }
}
