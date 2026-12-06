/* @ts-self-types="./index-page.d.ts" */
/** Bag navigation and retained page tabs on the reusable five-region frame. */
import {Bag} from '@genrojs/bag';
import {FramePage} from './frame-page.js';

export class IndexPage extends FramePage {
    static title = 'Application';
    static shellId = 'index';
    static datapath = 'index';
    static navigation = null;
    static navigationSelection = null;
    // The URL of the page that fills the center while no page is open, as `index_url` of GenroPy legacy.
    static indexUrl = null;
    static logoUrl = null;
    static sidebarTools = ['navigation', 'toolbar', 'settings'];
    static themeGroup = null;
    static css = ['/themes/gramlot-index/theme.css'];

    main(root) {
        const {navigation, datapath, shellId, navigationSelection, themeGroup} = this.constructor;
        if (!(navigation instanceof Bag)) throw new TypeError('IndexPage.navigation must be a Bag');
        if (themeGroup !== null && (typeof themeGroup !== 'string' || !themeGroup.trim())) {
            throw new TypeError('IndexPage.themeGroup must be nonempty text');
        }
        const frame = root.framePane({id:`${shellId}-frame`, class:'gramlot-index-frame', height:'100%', min_height:0});
        for (const [destination_path,value] of Object.entries({
            '.navigation':navigation, '.navigationSelection':navigationSelection,
            '.active':null, '.opened':new Bag(), '.navigationOpen':true,
            '.settingsOpen':false, '.themeGroup':themeGroup,
        })) frame.dataSetter({datapath,destination_path,value});
        this.commandBar(frame);
        super.main(frame.center);
        const settings = frame.center.floatingPane({id:`${shellId}-settings`, title:this._texts().settings, datapath,
            open:'^.settingsOpen', width:'390px', height:'420px'});
        settings.frame.center.setAttr({padding:'12px', overflow:'auto'});
        this.settings(settings.frame.center);
    }
    commandBar(frame) {
        const {shellId, datapath, sidebarTools} = this.constructor;
        if (!sidebarTools.length) return;
        const region = frame.left;
        region.setAttr({id:`${shellId}-rail-region`, width:'42px', class:'gramlot-index-rail-region', datapath});
        const rail = region.menu({id:`${shellId}-rail`, class:'gramlot-index-rail',
            presentation:'bar', orientation:'vertical', labelPosition:'tooltip', icon_size:24,
            width:'100%', height:'100%', aria_label:this._texts().tools});
        for (const tool of sidebarTools) {
            if (tool && typeof tool === 'object' && !Array.isArray(tool)) {
                rail.menuline(tool);
            } else if (tool === 'toolbar') {
                this.toolbar(rail);
            } else if (tool === 'navigation') {
                rail.menuline({id:`${shellId}-navigation-button`, caption:this._texts().navigation, icon:'navigation',
                    checked:'^.navigationOpen', action:'gramlot_index.indexToggleNavigation'});
            } else if (tool === 'settings') {
                rail.menuline({id:`${shellId}-settings-button`, caption:this._texts().settings, icon:'settings',
                    checked:'^.settingsOpen', action:'gramlot_index.indexToggleSettings'});
            } else {
                throw new TypeError(`Unknown IndexPage sidebar tool: ${tool}`);
            }
        }
    }
    toolbar(rail) { rail.spacer({flex:1}); }
    top(pane) {
        pane.setAttr({height:'42px'});
        this.header(pane);
    }
    header(pane) {
        const header = pane.header({class:'gramlot-index-header'});
        if (this.constructor.logoUrl) header.img({src:this.constructor.logoUrl, alt:''});
        header.h1(this.constructor.title);
        return header;
    }
    left(pane) {
        pane.setAttr({width: '240px', splitter: true, nodeId:`${this.constructor.shellId}Navigation`,
            drawer: '^.navigationDrawer', drawer_label: this._texts().navigation});
        pane.dataFormula({result_path: '.navigationDrawer', func: 'gramlot_index.indexNavigationDrawer', open: '^.navigationOpen', _init: true});
        pane.dataController({func: 'gramlot_index.indexNavigationChange',
            [`subscribe_${this.constructor.shellId}Navigation_closable_change`]: true});
        // The search field above the tree, as the `searchOn` bar of the GenroPy legacy menu.
        const search = this._texts().search;
        pane.input({id: `${this.constructor.shellId}-navigation-search`, type: 'search', class: 'gramlot-index-search',
            value: '^.navigationSearch', default: '', live: true, placeholder: search, aria_label: search});
        pane.tree({node_label: 'tree', storepath: '.navigation',
            labelAttribute: 'title', hideValues: true, selectedPath: '^.navigationSelection',
            searchText: '^.navigationSearch'});
    }
    center(pane) {
        const tabs = {};
        const {indexUrl, shellId, title} = this.constructor;
        if (indexUrl !== null) {
            // The page of `indexUrl` has no tab. It gives its place to the tabs when a page opens.
            pane.dataFormula({result_path: '.indexHidden', func: 'gramlot_index.indexHidden', active: '^.active', _init: true});
            pane.dataFormula({result_path: '.tabsHidden', func: 'gramlot_index.indexTabsHidden', active: '^.active', _init: true});
            this.openframe(pane, {caption: title, url: indexUrl, id: `${shellId}-index`, hidden: '^.indexHidden'});
            tabs.hidden = '^.tabsHidden';
        }
        pane.tabContainer({node_label: 'tabs', tabMode: 'tabBar', height: '100%', selectedPage: '^.active', ...tabs});
    }
    behavior(shell) {
        shell.dataController({func: 'indexMount', _onStart: true});
    }
    index_panel(pane, {selection}) { this.panel(pane, selection.getNode('#0')); }
    panel(pane, node) {
        this.openframe(pane, {caption: node.attr.title ?? node.label, url: node.attr.url});
    }
    /** Add to `pane` the frame of the page `url`; return the iframe.
     * The page in the frame receives the settings of this page in its own `_gramlot.settings`.
     * The other keys are attributes of the iframe. */
    openframe(pane, {caption, url = null, ...kwargs} = {}) {
        if (typeof url !== 'string' || !url) throw new TypeError('IndexPage.openframe needs the url of the page');
        return pane.iframe({src: url, title: caption, width: '100%', height: '100%', border: 0,
            copy_paths: '_gramlot.settings', ...kwargs});
    }
}
IndexPage.registerSource('index_panel');
