/** The topic of the standard publication of the settings from a parent page to its child pages. */
export const SETTINGS_CHANGE = 'settings_change';
/** The Data branch of the settings of a page. */
export const SETTINGS = '_gramlot.settings';

// The reason of a write that comes from the parent page: the page does not send it again as its own change.
const REMOTE = 'gramlot-settings-change-remote';

/**
 * The standard publication `settings_change` of one page.
 *
 * A page starts it with `notifyChildren()`. Each change below the Data branch `_gramlot.settings` then goes to
 * all the child pages as one record `{path, evt, value, attr, index}`, the change record of `DataBinder`.
 * `path` is relative to the branch. A child page that connects receives the whole branch as one record.
 *
 * A page writes each record that it receives in its own `_gramlot.settings` (`received`, as `DataBinder.apply`).
 * It sends the branch to a child that connects. A child page of any level then has the settings of the pages
 * above it.
 */
export class ParentChanges {
    #app; #frames;
    #registration = null;
    #fromParent = false;

    constructor(app, frames) {
        this.#app = app;
        this.#frames = frames;
    }

    /** Send to the child pages the changes below `_gramlot.settings`. Returns the function that stops it. */
    notifyChildren() {
        if (this.#registration) throw new Error(`notifyChildren already sends the Data branch ${SETTINGS}`);
        const registration = this.#app.src.binding.router.register({path: SETTINGS, subtree: true,
            recipient: {receive: change => this.#receive(change)}});
        this.#registration = registration;
        const snapshot = this.#snapshot();
        if (snapshot) this.#frames.broadcast(SETTINGS_CHANGE, snapshot);
        return () => {
            registration.close();
            if (this.#registration === registration) this.#registration = null;
        };
    }

    /** One change below the branch: send its record to the child pages (as `DataBinder.receive`). */
    #receive(change) {
        if (change.reason === REMOTE) return;
        const ancestor = change.level === 'container';
        const node = ancestor ? this.#app.data.getNode(SETTINGS) : change.node;
        this.#frames.broadcast(SETTINGS_CHANGE, {
            path: ancestor || change.path === SETTINGS ? '' : change.path.slice(SETTINGS.length + 1),
            evt: ancestor ? (node ? 'upd_value' : 'del') : change.evt,
            value: node?.value ?? null, attr: {...node?.attr},
            index: change.index ?? null,
        });
    }

    /** The parent page sent `record`: write it in the Data of this page (as `DataBinder.apply`). */
    received(record) {
        const {data} = this.#app;
        const path = record.path ? SETTINGS + '.' + record.path : SETTINGS;
        this.#fromParent = true;
        if (record.evt === 'del') data.popNode(path, REMOTE);
        else if (record.evt === 'upd_attrs') data.getNode(path).setAttr(record.attr, REMOTE, false, false);
        else data.setItem(path, record.value, record.attr, record.index ?? '>', false, false, REMOTE);
    }

    /** Send the whole branch to the child page `peer`, which is now ready. */
    connected(peer) {
        if (!this.#registration && !this.#fromParent) return;
        const snapshot = this.#snapshot();
        if (snapshot) this.#frames.publishTo([peer], SETTINGS_CHANGE, snapshot);
    }

    dispose() {
        this.#registration?.close();
        this.#registration = null;
        this.#fromParent = false;
    }

    /** The record of the whole branch, or null when the page has no settings. */
    #snapshot() {
        const node = this.#app.data.getNode(SETTINGS);
        if (!node) return null;
        return {path: '', evt: 'upd_value', value: node.value ?? null, attr: {...node.attr}, index: null};
    }
}
