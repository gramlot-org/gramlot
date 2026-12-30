/* @ts-self-types="./multi-frame-page.d.ts" */
/** A bar of icons that opens other pages, each one in its frame, on the reusable five-region frame. */
import {Bag} from '@genrojs/bag';
import {SettingsPane} from './settings-pane.js';
import {FramePage} from './frame-page.js';

/**
 * A page that shows other pages, each one in its frame. The Python counterpart is
 * src/gramlot/page/multi_frame_page.py.
 *
 * Declare menu slots with `static menubar = 'home,*,settings'` or write the icons in
 * `menubar(bar)`. The page builds the bar with the methods that it
 * inherits: `this.openframe(bar, {caption, icon, url})` adds the icon of a frame and
 * `this.opensettings(bar)` adds the icon of the settings. `settings(options)` adds application
 * sections. The framework appends Tabs and Appearance.
 *
 * Each frame has one panel with an iframe. The iframe loads when the panel shows for the first time.
 *
 * The settings of the page go to the pages in the frames: the values below `_gramlot.settings` in the Data.
 * A field of the settings with `value: '^_gramlot.settings.<name>'` is one of these values. Each iframe
 * has `copy_paths: '_gramlot.settings'`: the page in the frame receives the branch when it connects, then
 * each change, and writes them in its own `_gramlot.settings`.
 * The browser methods are in `multi_frame_page.js`, the proxy `gramlot.frameManager`.
 */
export class MultiFramePage extends FramePage {
    static title = 'Application';
    static shellId = 'multiframe';
    static datapath = 'multiframe';
    // The tabs of the frames show at start; the field of the settings changes it.
    static showTabs = true;
    static menubar = null;
    static themeGroup = null;
    static css = ['/themes/gramlot-index/theme.css'];
    // The file of this class. The files of `css_requires` and `js_requires` are beside it. A Python class
    // has `__module__`; a JavaScript class says its file.
    static module_url = import.meta.url;
    static css_requires = 'multi_frame_page';
    static js_requires = 'multi_frame_page';

    _frameData(frame, urls, active, extra, context = {}) {
        const {themeGroup, styleThemes} = this.constructor;
        if (themeGroup !== null && (typeof themeGroup !== 'string' || !themeGroup.trim())) {
            throw new TypeError('MultiFramePage.themeGroup must be nonempty text');
        }
        for (const [destination_path,value] of Object.entries({
            '.urls':urls, '.opened':new Bag(), '.selected':new Bag(), '.active':active,
            '.themeGroup':themeGroup, '.styleThemes':styleThemes, ...extra,
        })) frame.dataSetter({...context,destination_path,value});
    }

    main(root) {
        const {shellId, datapath, showTabs} = this.constructor;
        // `openframe` adds one record for each frame: `{code, caption, url}`.
        this.frames = [];
        const frame = root.framePane({id:`${shellId}-frame`, class:'gramlot-index-frame', height:'100%', min_height:0});
        this.commandBar(frame);
        const urls = new Bag();
        for (const record of this.frames) urls.setItem(record.code, record.url);
        this._frameData(frame, urls, this.frames[0]?.code ?? null,
            {'.settingsOpen':false, '.showTabs':showTabs}, {datapath});
        super.main(frame.center);
        const settings = frame.center.floatingPane({id:`${shellId}-settings`, title:'Settings', datapath,
            open:'^.settingsOpen', width:'var(--gramlot-comp-settings-width, 44rem)', height:'var(--gramlot-comp-settings-height, 478px)'});
        settings.frame.center.setAttr({padding:'12px', overflow:'auto'});
        new SettingsPane(settings.frame.center, {page:this});
    }

    commandBar(frame) {
        const {shellId, datapath, menubar} = this.constructor;
        const region = frame.left;
        region.setAttr({id:`${shellId}-menubar-region`, width:'calc(var(--gramlot-rail-width, max(36px, var(--gramlot-touch-target, 0px))) + 6px)', class:'gramlot-index-rail-region', datapath});
        const bar = region.menu({slots:menubar, id:`${shellId}-menubar`, class:'gramlot-index-rail',
            presentation:'bar', orientation:'vertical', labelPosition:'tooltip', icon_size:24,
            width:'100%', height:'100%', aria_label:'Application tools'});
        if (menubar === null) this.menubar(bar);
    }

    /** Write the bar of icons: the page defines it. */
    menubar(bar) {
        throw new Error('A MultiFramePage defines menubar as a slot sequence or a method');
    }

    /** Add the standard settings button to the declared menu. */
    slot_settings(bar) { this.opensettings(bar); }

    /** Add to `bar` the icon that shows the frame of the page `url`; return the menuline.
     * The other keys are attributes of the menuline. */
    openframe(bar, {caption, icon = null, url = null, ...kwargs} = {}) {
        if (typeof url !== 'string' || !url) throw new TypeError('MultiFramePage.openframe needs the url of the page');
        const code = `frame_${this.frames.length}`;
        this.frames.push({code, caption, url});
        return bar.menuline({id:`${this.constructor.shellId}-${code}`, caption, icon,
            checked:`^.selected.${code}`, action:'gramlot.frameManager.open',
            parameters:{frame:code}, ...kwargs});
    }

    /** Add to `bar` the icon that opens and closes the panel of the settings; return the menuline. */
    opensettings(bar, kwargs = {}) {
        return bar.menuline({id:`${this.constructor.shellId}-settings-button`, caption:'Settings',
            icon:'settings', checked:'^.settingsOpen',
            action:'gramlot.frameManager.toggleSettings', ...kwargs});
    }

    _commonSettings(options) {
        const fields = options.section('tabs', 'Tabs').formlet({columns:1});
        fields.checkbox({id:`${this.constructor.settingsId ?? this.constructor.shellId}-showTabs`,
            lbl:'Tabs', value:'^.showTabs', mode:'switch'});
    }

    center(pane) {
        pane.dataFormula({result_path:'.framesClass', func:'gramlot.frameManager.framesClass', showTabs:'^.showTabs', _init:true});
        const tabs = pane.tabContainer({node_label:'frames', tabMode:'tabBar', height:'100%',
            selectedPage:'^.active', class:'^.framesClass'});
        for (const record of this.frames) {
            const panel = tabs.contentPane({node_label:record.code, pageName:record.code, title:record.caption,
                height:'100%', overflow:'hidden', detachable:true});
            panel.iframe({id:`${this.constructor.shellId}-${record.code}-iframe`, src:`^.opened.${record.code}`,
                title:record.caption, width:'100%', height:'100%', display:'block', border:0,
                copy_paths:'_gramlot.settings'});
        }
    }

    behavior(shell) {
        shell.dataController({func:'gramlot.frameManager.mount', _onStart:true});
        shell.dataController({func:'gramlot.frameManager.frameSelected', active:'^.active', _init:true});
    }
}

/** One persistent frame per authorized app and an optional initial Home. */
export class AppSwitcher extends MultiFramePage {
    static logoUrl = null;
    apps() { throw new Error('An AppSwitcher defines apps()'); }

    main(root) {
        const {shellId, datapath, title} = this.constructor;
        const apps = this.apps();
        const records = apps.getNodes();
        const urls = new Bag();
        for (const {label, attr} of records) {
            if (label === 'home' || !/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(label)) {
                throw new TypeError(`Invalid application key ${label}`);
            }
            if (!attr.title.trim() || !/^\/(?![/\\])/.test(attr.url) || /\s/.test(attr.url)) {
                throw new TypeError(`Invalid application title or local URL for ${label}`);
            }
            urls.setItem(label, attr.url);
        }
        const active = this.home ? 'home' : records[0]?.label ?? null;
        const shell = root.div({id:shellId, datapath, height:'100%', min_height:0, display:'flex', flex_direction:'column'});
        this._frameData(shell, urls, active, {'.apps':apps, '.shareWidgets':true});
        shell.menu({presentation:'bar', aria_label:title, icon_size:20, height:'44px', min_width:0,
            slots:records.length ? 'brand,*,appNavigation' : 'brand', flex_shrink:0});
        const stack = shell.stackContainer({selectedPage:'^.active', default_selectedPage:active, flex:1, min_height:0});
        if (this.home) this.home(stack.contentPane({pageName:'home', height:'100%', overflow:'auto'}));
        for (const {label, attr} of records) {
            const iframe = `${shellId}-${label}-iframe`;
            const panel = stack.contentPane({pageName:label, height:'100%', overflow:'hidden'});
            panel.iframe({id:iframe, title:attr.title, src:`^.opened.${label}`,
                width:'100%', height:'100%', display:'block', border:0});
            shell.dataController({func:'gramlot_hosted.host', _onStart:true, iframe, path:`.hosted.${label}`});
        }
        this.behavior(shell);
    }

    slot_brand(bar) {
        const {logoUrl, title} = this.constructor;
        const brand = bar.menuline({group:true});
        if (logoUrl) brand.img({src:logoUrl, width:'26px', height:'26px', alt:''});
        brand.strong(title, {margin_inline_start:'6px'});
    }

    slot_appNavigation(bar) {
        const {shellId, title} = this.constructor;
        const menu = bar.menuline({caption:'Navigation', icon:'applications'}).menu({id:`${shellId}-navigation`});
        menu.contentPane({width:'min(340px, 88vw)', max_height:'75dvh', overflow:'auto'}).navigationList({
            storepath:'.apps', selectedPath:'^.active', autofocus:true, aria_label:title,
            action:'gramlot.frameManager.choose'});
    }
}
