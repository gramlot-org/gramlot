/**
 * The browser methods of MultiFramePage (multi_frame_page.py): the proxy `gramlot.multiframe`.
 * The Data of the page is below the datapath of the page: `urls`, `opened`, `selected`, `active`,
 * `settingsOpen`, `showTabs`, `shared`.
 */
gramlot.addProxy('multiframe', {
    /**
     * Connect the settings of appearance, palette and theme to this document and to its frames.
     * Send to the frames the changes of the values below `shared`, with the publication `parent_change`.
     */
    mount(node) {
        const path = node.parentNode.absDatapath('.');
        const releaseTheme = gramlot.dom.mountIndexTheme(path);
        const releaseShared = gramlot.notifyChildren(`${path}.shared`);
        gramlot.src.renderer.onDispose(node.parentNode, () => { releaseShared(); releaseTheme(); });
    },

    /** The action of an icon of the menubar: show the frame of the icon. */
    openFrame(node) {
        node.setRelativeData('.active', node.getAttr('parameters').frame);
    },

    /** The active frame changed: load its page the first time and mark its icon. */
    frameSelected(node, {active}) {
        const urls = node.getRelativeData('.urls');
        for (const frame of urls.getNodes()) {
            node.setRelativeData(`.selected.${frame.label}`, frame.label === active);
        }
        if (active == null || !urls.getNode(active)) return;
        if (!node.getRelativeData(`.opened.${active}`)) {
            node.setRelativeData(`.opened.${active}`, urls.getItem(active));
        }
    },

    /** The action of the icon of the settings: open or close the panel of the settings. */
    toggleSettings(node) {
        node.setRelativeData('.settingsOpen', !node.getRelativeData('.settingsOpen'));
    },

    /** The class of the container of the frames: it hides the tabs when `showTabs` is false. */
    framesClass({showTabs}) {
        return showTabs ? 'gramlot-multiframe-frames' : 'gramlot-multiframe-frames gramlot-multiframe-no-tabs';
    },
});
