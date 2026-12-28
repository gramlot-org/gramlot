import {callLogic, isLogicMethod} from './binding/hooks.js';

// The family channel between a host page and the page in one of its iframes.
const CHANNEL = 'hostedToolbar';
// The reason of a Data write that comes from the other page.
const REASON = 'gramlot-hosted-toolbar';
// An ID is also one segment of a Data path of the host.
const ID = /^[A-Za-z][A-Za-z0-9_-]*$/;

function isMapping(value) {
    return value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}
function isPreference(value) {
    return value === null || ['string', 'boolean'].includes(typeof value) || Number.isFinite(value);
}
function checkedId(id) {
    if (typeof id !== 'string' || !ID.test(id)) throw new TypeError(`Invalid hosted toolbar ID: ${id}`);
    return id;
}
/** The IDs of a list separated by commas. */
function idSet(value = null) {
    if (value === null) return new Set();
    if (typeof value !== 'string') throw new TypeError('Hosted toolbar IDs require text separated by commas');
    return new Set(value.split(',').map(id => checkedId(id.trim())));
}
/** The entries of a mapping with checked IDs. */
function idEntries(value = null) {
    if (value === null) return [];
    if (!isMapping(value)) throw new TypeError('A hosted toolbar offer requires mappings');
    return Object.entries(value).map(([id, item]) => [checkedId(id), item]);
}

/**
 * One primary toolbar for a host page and the page in its iframe.
 *
 * The child page declares an offer: command IDs, boolean states and scalar preferences. The host page declares
 * one iframe, one Data branch and the IDs that it accepts. The host asks for the offer, writes the accepted IDs
 * in its branch and answers. The child then writes true in its `accepted_path`.
 *
 * No Data path and no code crosses the frame. FrameMessages checks the window, the origin and the session.
 *
 * Messages of the host: `request`, `accept`, `activate`, `preference`, `release`.
 * Messages of the child: `offer`, `withdraw`.
 */
export class HostedToolbar {
    #app; #frames;
    // The declaration of this page as a child, and the parent page that asked for it.
    #offer = null;
    #parent = null;
    // The declarations of this page as a host: absolute Data path -> declaration.
    #hosts = new Map();

    constructor(app, frames) {
        this.#app = app;
        this.#frames = frames;
        frames.registerChannel(CHANNEL, this, true);
    }

    /** Offer commands, states and preferences of this page to its parent page, for the life of `node`. */
    offer(node, {accepted_path, commands, states, preferences}) {
        if (this.#offer) throw new Error('A page has one hosted toolbar offer');
        const path = value => this.#path(node, value);
        const offer = {
            node, acceptedPath: path(accepted_path), accepted: false, sequence: 0, registrations: [],
            commands: new Map(idEntries(commands).map(([id, command]) => {
                if (!isMapping(command) || !isLogicMethod(command.action)) {
                    throw new TypeError(`The hosted command '${id}' requires the name of a logic method`);
                }
                return [id, {action: command.action, enabled: command.enabled == null ? null : path(command.enabled)}];
            })),
            states: new Map(idEntries(states).map(([id, value]) => [id, path(value)])),
            preferences: new Map(idEntries(preferences).map(([id, value]) => [id, path(value)])),
        };
        this.#offer = offer;
        const enabled = [...offer.commands.values()].map(command => command.enabled).filter(value => value !== null);
        this.#watch(offer, new Set([...enabled, ...offer.states.values(), ...offer.preferences.values()]),
            () => this.#sendOffer());
        this.#write(offer.acceptedPath, false);
        this.#track(node, () => {
            this.#offer = null;
            this.#stop(offer);
            if (this.#app.state === 'disposed') return;
            if (this.#parent) this.#send(this.#parent, {op: 'withdraw'});
            this.#write(offer.acceptedPath, false);
        });
        this.#sendOffer();
    }

    /** Accept the listed IDs of the page in `iframe` and write them below `path`, for the life of `node`. */
    host(node, {iframe, path, commands, states, preferences}) {
        if (typeof iframe !== 'string' || !iframe) throw new TypeError('A hosted toolbar requires the id of an iframe');
        const host = {iframe, path: this.#path(node, path), commands: idSet(commands), states: idSet(states),
            preferences: idSet(preferences), peer: null, accepted: false, sequence: 0, registrations: []};
        if ([...this.#hosts.values()].some(other => other.path === host.path || other.iframe === iframe)) {
            throw new Error('Each hosted toolbar requires its own iframe and Data path');
        }
        this.#hosts.set(host.path, host);
        this.#reset(host);
        for (const id of host.preferences) {
            const target = `${host.path}.preferences.${id}`;
            this.#watch(host, [target], () => {
                if (!host.accepted) return;
                const value = this.#read(target);
                if (!isPreference(value)) throw new TypeError(`The hosted preference '${id}' requires a scalar value`);
                this.#send(host.peer, {op: 'preference', id, value, sequence: ++host.sequence});
            });
        }
        this.#track(node, () => {
            this.#hosts.delete(host.path);
            this.#stop(host);
            if (this.#app.state === 'disposed') return;
            if (host.peer) this.#send(host.peer, {op: 'release'});
            this.#reset(host);
        });
        this.sync();
    }

    /** Run `command` in the page whose host Data branch is the datapath of `node`. */
    activate(node, command) {
        const path = node.absDatapath('.');
        const host = this.#hosts.get(path);
        if (!host) throw new Error(`No hosted toolbar at the Data path '${path}'`);
        if (!host.commands.has(command)) throw new Error(`The host does not accept the command '${command}'`);
        if (!host.accepted) throw new Error('The hosted page is not connected');
        this.#send(host.peer, {op: 'activate', id: command});
    }

    /** Ask each declared page that is ready for its offer. */
    sync() {
        for (const peer of this.#frames.connections) this.changed(peer);
    }

    /** Family channel: the state of the page `peer` changed. */
    changed(peer) {
        if (this.#app.state !== 'started' || peer.parent || !peer.ready || !peer.known || !peer.channels?.[CHANNEL]) return;
        const host = this.#hostOf(peer);
        if (!host || host.peer === peer || !this.#sameOrigin(peer)) return;
        // Another page can take the place of the declared page before the first one disconnects.
        if (host.peer) this.#reset(host);
        host.peer = peer;
        this.#send(peer, {op: 'request'});
    }

    /** Family channel: the page `peer` is no longer connected. */
    disconnected(peer) {
        if (this.#parent === peer) this.#leave();
        for (const host of this.#hosts.values()) {
            if (host.peer !== peer) continue;
            host.peer = null;
            this.#reset(host);
        }
    }

    /** Family channel: a message of the page `peer`. */
    receive(peer, message) {
        if (peer.kind !== 'iframe' || !this.#sameOrigin(peer)) {
            throw new Error('A hosted toolbar requires an iframe of the same origin');
        }
        if (peer.parent) this.#receiveFromHost(peer, message);
        else this.#receiveFromChild(peer, message);
    }

    dispose() {
        this.#offer = null;
        this.#parent = null;
        this.#hosts.clear();
    }

    #receiveFromHost(peer, message) {
        const offer = this.#offer;
        if (message.op === 'request') {
            this.#parent = peer;
            if (offer) offer.sequence = 0;
            this.#sendOffer();
            return;
        }
        if (message.op === 'release') {
            this.#leave();
            return;
        }
        if (!['accept', 'activate', 'preference'].includes(message.op)) throw new Error('Unknown hosted toolbar message');
        // The message can cross the withdrawal of the offer.
        if (!offer || this.#parent !== peer) return;
        if (message.op === 'accept') {
            offer.accepted = true;
            this.#write(offer.acceptedPath, true);
            return;
        }
        if (!offer.accepted) return;
        if (message.op === 'activate') {
            const command = offer.commands.get(message.id);
            if (!command) throw new Error(`This page does not offer the command '${message.id}'`);
            // The page can disable the command before the click arrives.
            if (!this.#enabled(command)) return;
            callLogic(this.#app.src.binding, offer.node, command.action, {command: message.id});
            return;
        }
        const path = offer.preferences.get(message.id);
        if (!path) throw new Error(`This page does not offer the preference '${message.id}'`);
        if (!isPreference(message.value) || !Number.isSafeInteger(message.sequence)) {
            throw new TypeError(`The hosted preference '${message.id}' requires a scalar value`);
        }
        offer.sequence = message.sequence;
        this.#write(path, message.value);
        // The host receives the value that this page has after its own controllers ran.
        this.#sendOffer();
    }

    #receiveFromChild(peer, message) {
        if (!['offer', 'withdraw'].includes(message.op)) throw new Error('Unknown hosted toolbar message');
        const host = this.#hostOf(peer);
        // Only the page that this host asked can answer.
        if (!host || host.peer !== peer) return;
        if (message.op === 'withdraw') {
            this.#reset(host);
            return;
        }
        const commands = new Map(idEntries(message.commands));
        const states = new Map(idEntries(message.states));
        const preferences = new Map(idEntries(message.preferences));
        if ([...commands.values(), ...states.values()].some(value => typeof value !== 'boolean')
            || ![...preferences.values()].every(isPreference) || !Number.isSafeInteger(message.sequence)) {
            throw new TypeError('Invalid hosted toolbar offer');
        }
        this.#project(host, commands, states);
        // An older offer does not replace a preference that the host wrote after it.
        if (message.sequence === host.sequence) {
            for (const id of host.preferences) {
                this.#write(`${host.path}.preferences.${id}`, preferences.get(id) ?? null);
            }
        }
        if (host.accepted) return;
        host.accepted = true;
        this.#write(`${host.path}.accepted`, true);
        this.#send(peer, {op: 'accept'});
    }

    /** The host is lost: the page shows its own toolbar again. */
    #leave() {
        this.#parent = null;
        if (!this.#offer) return;
        this.#offer.accepted = false;
        this.#write(this.#offer.acceptedPath, false);
    }

    #sendOffer() {
        const offer = this.#offer;
        if (!offer || !this.#parent) return;
        const preferences = [...offer.preferences].map(([id, path]) => {
            const value = this.#read(path);
            if (!isPreference(value)) throw new TypeError(`The hosted preference '${id}' requires a scalar value`);
            return [id, value];
        });
        this.#send(this.#parent, {op: 'offer', sequence: offer.sequence,
            commands: Object.fromEntries([...offer.commands].map(([id, command]) => [id, this.#enabled(command)])),
            states: Object.fromEntries([...offer.states].map(([id, path]) => [id, this.#flag(path)])),
            preferences: Object.fromEntries(preferences)});
    }

    /** Write the state of a host without an accepted page. */
    #reset(host) {
        host.accepted = false;
        host.sequence = 0;
        this.#write(`${host.path}.accepted`, false);
        this.#project(host, new Map(), new Map());
        for (const id of host.preferences) this.#write(`${host.path}.preferences.${id}`, null);
    }

    #project(host, commands, states) {
        for (const id of host.commands) {
            this.#write(`${host.path}.commands.${id}.hidden`, !commands.has(id));
            this.#write(`${host.path}.commands.${id}.disabled`, commands.get(id) !== true);
        }
        for (const id of host.states) this.#write(`${host.path}.states.${id}`, states.get(id) === true);
    }

    #hostOf(peer) {
        if (peer.kind !== 'iframe' || !peer.node) return null;
        const frame = this.#app.dom.getDomNode(peer.node);
        for (const host of this.#hosts.values()) {
            if (frame && this.#frames.frameElement(host.iframe) === frame) return host;
        }
        return null;
    }
    #sameOrigin(peer) { return peer.origin !== 'null' && peer.origin === this.#frames.origin; }
    #send(peer, message) {
        // A close removes the connection before the declarations of the page end.
        if (this.#frames.isConnected(peer.window)) this.#frames.send(peer.window, CHANNEL, message);
    }
    #enabled(command) { return command.enabled === null || this.#flag(command.enabled); }
    #flag(path) {
        const value = this.#read(path) ?? false;
        if (typeof value !== 'boolean') throw new TypeError(`The hosted state at '${path}' requires a boolean value`);
        return value;
    }
    #path(node, value) {
        if (typeof value !== 'string' || !value || /[\^=?]/.test(value)) {
            throw new TypeError('A hosted toolbar requires plain Data paths');
        }
        const path = node.absDatapath(value);
        if (path === null) throw new Error(`The hosted toolbar path '${value}' has no Data context`);
        return path;
    }
    #read(path) { return this.#app.data.getItem(path) ?? null; }
    #write(path, value) {
        if (this.#app.state === 'disposed') return;
        this.#app.data.setItem(path, value, null, '>', false, true, REASON);
    }
    #watch(declaration, paths, changed) {
        for (const path of paths) {
            declaration.registrations.push(this.#app.src.binding.router.register({path, recipient: {
                receive: change => { if (change.reason !== REASON) changed(); }}}));
        }
    }
    #stop(declaration) { for (const registration of declaration.registrations) registration.close(); }
    #track(node, release) { this.#app.src.binding.bindingFor(node).track(release); }
}

/** The named logic of the hosted toolbar: the group `gramlot_hosted`. */
export class HostedToolbarLogic {
    /** The `dataController` of the page in the iframe. */
    offer(node, params) { this.page._frames.hostedToolbar.offer(node, params); }
    /** The `dataController` of the host page. */
    host(node, params) { this.page._frames.hostedToolbar.host(node, params); }
    /** The action of a menu line of the host page. */
    activate(node, {parameters}) { this.page._frames.hostedToolbar.activate(node, parameters.command); }
}
