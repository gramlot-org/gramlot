/* @ts-self-types="./index-page-runtime.d.ts" */
import {Bag} from '@genrojs/bag';
import {widgetSettings} from './view/labelbox.js';

// Built-in texts by language of the page locale; English when the language has none.
const TEXTS = {
    en: {openFailed:'Page could not be opened', callbackFailed:'Page load callback failed'},
    it: {openFailed:'Impossibile aprire la pagina', callbackFailed:'Errore nella callback di caricamento della pagina'},
};

/** Coordinate a declared navigation Bag and tabContainer through Source and Data.
 * Region contents, drawer presentation, themes and application controls belong to the Page.
 */
export function mountIndexPage(renderer, root, onSelection = () => {}, prepareEntry = () => {},
    {state = root.absDatapath('.'), createEntry = null,
        onLoad = () => {}} = {}) {
    // The coordinator keeps the Data path of its state and its own Source node; every Bag and every
    // other node is read at its address when it is used.
    if (typeof state !== 'string' || !state) throw new TypeError('IndexPage state must be a Data path');
    const data = renderer.binding.gramlot.data;
    const language = renderer.binding.gramlot.locale.split('-')[0].toLowerCase();
    const texts = TEXTS[language] ?? TEXTS.en;
    const read = name => data.getItem(`${state}.${name}`);
    const write = (name, value) => data.setItem(`${state}.${name}`, value);
    const navigation = () => read('navigation');
    if (!(navigation() instanceof Bag)) throw new TypeError('IndexPage navigation must be a Bag');
    const releaseTheme = renderer.binding.gramlot.dom.mountIndexTheme(state);
    const tabs = () => root.value.getNode('frame.center.tabs');
    const builder = root.builder;
    const entries = new Map();
    const context = {entries, disposed: false, selecting: false, sequence: 0, requested: null};
    root._internal.indexContext = context;
    // `pane` and `node` resolve the tab panel and the navigation node by label and path on each access.
    const createRecord = ({url, path, title, paneLabel, loading}) => ({url, path, title, paneLabel, loading,
        get pane() { return tabs().value?.getNode(this.paneLabel) ?? null; },
        get node() { return navigation().getNode(this.path); }});
    for (const record of read('opened').getNodes()) {
        const {url, path, title} = record.attr;
        const entry = createRecord({url, path, title, paneLabel: record.label, loading: false});
        prepareEntry(entry);
        entries.set(url, entry);
        context.sequence++;
    }
    const notifyLoad = (entry, status, error) => {
        try { onLoad(entry.url, status, error); }
        catch (callbackError) { renderer.binding.reportError(callbackError, texts.callbackFailed); }
    };
    const finishLoad = (entry, status, error) => {
        if (!entry.loading) return;
        entry.loading = false;
        notifyLoad(entry, status, error);
    };
    const activate = entry => {
        if (context.disposed) return;
        context.selecting = true;
        try {
            write('active', entry.url);
            write('navigationSelection', entry.path);
            onSelection(entries, entry.url);
        } finally { context.selecting = false; }
    };
    const forget = paneLabel => {
        if (read('opened').getNode(paneLabel)) read('opened').popNode(paneLabel);
    };
    // Includes validation and preparation errors before the asynchronous load starts.
    function requestSelection(path) {
        void select(path).catch(error => {
            if (!context.disposed) renderer.binding.reportError(error, texts.openFailed);
        });
    }
    async function select(path) {
        const node = navigation().getNode(path);
        if (!node) throw new Error(`Unknown index navigation path: ${path}`);
        const url = node.attr.url;
        if (url == null) return; // A folder may have children without its own page.
        if (typeof url !== 'string' || !url) throw new TypeError('IndexPage URL must be nonempty text');
        context.requested = url;
        let entry = entries.get(url);
        if (entry) {
            entry.path = path;
            activate(entry);
            return;
        }
        while (tabs().value !== null && tabs().value.getNode(`page${context.sequence}`)) context.sequence++;
        const paneLabel = `page${context.sequence++}`;
        const baseTitle = node.attr.title ?? node.label;
        const titles = new Set([...entries.values()].map(entry => entry.title));
        let title = baseTitle;
        for (let suffix = 1; titles.has(title); suffix++) title = `${baseTitle} (${suffix})`;
        builder.wrapSource(tabs()).contentPane({node_label: paneLabel,
            title, pageName: url, height: '100%', closable: true,
            detachable: node.attr.detachable ?? true,
            badge: `^${state}.navigation.${path}?badge`, badge_color: `^${state}.navigation.${path}?badge_color`});
        const previous = read('active');
        entry = createRecord({url, path, title, paneLabel, loading: true});
        entries.set(url, entry);
        try {
            notifyLoad(entry, 'loading');
            if (context.disposed || entries.get(url) !== entry) return;
            activate(entry);
            if (context.disposed || entries.get(url) !== entry) return;
            if (createEntry) await createEntry(entry);
            else builder.wrapSource(entry.pane).iframe({
                src: url, title: baseTitle, width: '100%', height: '100%', border: 0,
                copy_paths: '_gramlot.settings',
            });
            if (context.disposed || entries.get(url) !== entry) return;
            read('opened').setItem(paneLabel, null, {url, path: entry.path, title: entry.title});
            prepareEntry(entry);
        } catch (error) {
            if (context.disposed || entries.get(url) !== entry) return;
            try {
                renderer.binding.reportError(error, texts.openFailed);
                entries.delete(url);
                forget(paneLabel);
                if (entry.pane) tabs().value.popNode(paneLabel);
                if (!context.disposed && context.requested === url) {
                    const restored = entries.get(previous);
                    context.requested = restored?.url ?? null;
                    if (restored) activate(restored);
                    else {
                        context.selecting = true;
                        try {
                            write('active', null);
                            write('navigationSelection', null);
                            onSelection(entries, null);
                        } finally { context.selecting = false; }
                    }
                }
            } finally { finishLoad(entry, 'error', error); }
            return;
        }
        if (context.disposed || entries.get(url) !== entry) return;
        finishLoad(entry, 'ready');
        if (!context.disposed && entries.get(url) === entry && context.requested === url) activate(entry);
    }
    // Source structure: a panel removed from the tabs, by the user or by the application, closes its entry.
    // The subscription is on the Source root; the tabs are recognised by their path below the coordinator.
    const sourceSubscription = `${root.getAttr('id')}-page-close`;
    const source = builder.source;
    const tabsPath = [...root.fullpath.split('.').slice(1), 'frame', 'center', 'tabs'].join('.');
    source.subscribe(sourceSubscription, {any: event => {
        if (event.evt !== 'del' || (event.pathlist ?? []).join('.') !== tabsPath) return;
        const entry = [...entries.values()].find(candidate => candidate.paneLabel === event.node.label);
        if (!entry) return;
        const {url, paneLabel} = entry;
        if (context.disposed || renderer.disposed || entries.get(url) !== entry) return;
        entries.delete(url);
        forget(paneLabel);
        try {
            if (read('active') === url) {
                const next = [...entries.values()].at(-1);
                context.requested = next?.url ?? null;
                if (next) activate(next);
                else {
                    context.selecting = true;
                    try { write('active', null); write('navigationSelection', null); onSelection(entries, null); }
                    finally { context.selecting = false; }
                }
            } else onSelection(entries, read('active'));
        } finally { finishLoad(entry, 'cancelled'); }
    }});
    // Data: a change at navigationSelection or active, written by the tree or the tabs, selects a page.
    const router = renderer.binding.router;
    const registrations = [
        router.register({path: `${state}.navigationSelection`, recipient: {receive: () => {
            if (context.selecting || context.disposed) return;
            const path = read('navigationSelection');
            if (path !== null) requestSelection(path);
        }}}),
        router.register({path: `${state}.active`, recipient: {receive: () => {
            if (context.selecting || context.disposed) return;
            const entry = entries.get(read('active'));
            if (entry) { context.requested = entry.url; activate(entry); }
        }}})];
    const dispose = () => {
        if (context.disposed) return;
        context.disposed = true;
        releaseTheme();
        for (const registration of registrations) registration.close();
        source.unsubscribe(sourceSubscription, {any: true});
        for (const entry of entries.values()) if (entry.loading) {
            if (entry.pane) tabs().value.popNode(entry.paneLabel);
            finishLoad(entry, 'cancelled');
        }
        entries.clear();
        if (root._internal.indexContext === context) delete root._internal.indexContext;
    };
    context.dispose = dispose;
    renderer.onDispose(root, dispose);
    const active = entries.get(read('active'));
    if (active) activate(active);
    else if (read('navigationSelection') !== null) requestSelection(read('navigationSelection'));
    return context;
}

/** Re-export as the page's Logic; application Logic may delegate to indexMount. */
export class IndexLogic {
    indexMount(node, {onSelection, prepareEntry, ...options} = {}) {
        mountIndexPage(this.page.src.renderer, node.parentNode, onSelection, prepareEntry, options);
    }
    /** Center a mixer control or the visual editor's density preview. */
    indexResetSlider(node) {
        node.SET(node.getAttr('value'), (node.getAttr('min') + node.getAttr('max')) / 2);
    }
    indexWidgetStep({key, role}) {
        return widgetSettings['widgets.'+key].indexOf(role ?? 'theme') - 1;
    }
    indexWidgetStepLabel({step}) {
        return step === -1 ? 'Auto' : String(step);
    }
    indexSetWidgetStep(node, {key, step}) {
        node.SET('.widgets.'+key, widgetSettings['widgets.'+key][step+1]);
    }
    indexResetWidgets(node) {
        for (const key of ['customColor','customBackground','customBorder']) node.SET('.widgets.'+key, '#000000');
        node.SET('.lbl_position', 'TL');
        for (const key of ['variant','color','background','border','shadow','radius']) node.SET('.widgets.' + key, 'theme');
    }
    indexResetStyling(node) {
        node.FIRE('.reset');
    }
    indexDensityScale(node, {density}) {
        for (const tick of node.parentNode.value.getNodes()) {
            if (tick.nodeTag !== 'span') continue;
            const selected = tick.getAttr('data_step') === density;
            if (selected !== (tick.getAttr('class') === 'selected')) tick.setAttr({class:selected ? 'selected' : ''});
        }
    }
    /** The Navigation tool: open or close the navigation region. */
    indexToggleNavigation(node) {
        node.setRelativeData('.navigationOpen', !node.getRelativeData('.navigationOpen'));
    }
    /** The Settings tool: open or close the settings window. */
    indexToggleSettings(node) {
        node.setRelativeData('.settingsOpen', !node.getRelativeData('.settingsOpen'));
    }
    /** The `drawer` value of the navigation region for `open`. */
    indexNavigationDrawer({open}) {
        return open ? true : 'close';
    }
    /** The `hidden` value of the navigation region without a drawer handle: hidden while navigation is closed. */
    indexNavigationHidden({open}) {
        return !open;
    }
    /** The `hidden` value of the page of `index_url`: hidden while a page is open. */
    indexHidden({active}) {
        return active != null;
    }
    /** The `hidden` value of the tabs of a page with `index_url`: hidden while no page is open. */
    indexTabsHidden({active}) {
        return active == null;
    }
    /** Keep `navigationOpen` equal to the region state when the user closes or opens its drawer. */
    indexNavigationChange(node, {open}) {
        node.setRelativeData('.navigationOpen', open);
    }
}
export {THEME_READY, THEME_SET, THEMES, APPEARANCES} from './index-theme.js';
