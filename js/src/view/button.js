/** Shared command engine for the built-in button components (GC-310 §045).
 * One action, nested provider or fire mechanism. Components own presentation and
 * target selection; this binding owns execution, ask, delay and disposal.
 */

import {SourceBag} from '@genrojs/builders';
import {invokeHook} from '../binding/hooks.js';
import {captureCommand} from './menu-command.js';

// The time a click without `_delay` disables the button, as legacy `'*pendingclick*'` (`_ButtonLogic.clickHandler`).
const PENDING_CLICK_MS = 200;

export class ButtonBinding {
    #binding;
    #record;
    #cancelDelay = null;
    #pendingCount = 0;
    #activations = new Set();
    #warnedCommand = null;

    /** The binding of a Gramlot button; html_button remains native despite its DOM tag. */
    static for(binding, record) {
        const element = record.element;
        if (!element?.constructor.gramlotComponent?.command) return null;
        return new ButtonBinding(binding, record);
    }

    constructor(binding, record) {
        this.#binding = binding;
        this.#record = record;
    }

    get binding() { return this.#binding; }
    get node() { return this.binding.node; }
    get element() { return this.#record.element; }

    /** The `dataController` and `dataRpc` children of the button, in Source order. */
    get controllers() {
        const value = this.node.value;
        if (!value?.getNodes) return [];
        return value.getNodes().filter(child => child.nodeTag === 'dataController' || child.nodeTag === 'dataRpc');
    }

    /**
     * 'controller' | 'action' | 'fire' | null, from the current Source. Several `dataController` or
     * `dataRpc` children, or two mechanisms together, are an error naming the button (P10).
     */
    get actionOwner() {
        if(this.node.hasAttr('action')) return this.node;
        if(this.node.nodeTag==='menuline') {
            for(let parent=this.node.parentNode;parent;parent=parent.parentNode) {
                if(parent.nodeTag==='menu' && parent.hasAttr('action')) return parent;
                if(!['menu','menuline'].includes(parent.nodeTag)) break;
            }
        }
        return null;
    }
    get mechanism() {
        const node = this.node;
        const controllers = this.controllers;
        if (controllers.length > 1) {
            throw new Error(`${node.nodeTag} '${node.label}': several dataController or dataRpc children; a button has one click mechanism`);
        }
        const attrs = node.getAttr() ?? {};
        const found = [];
        if (controllers.length) found.push('controller');
        if (attrs.action != null) found.push('action');
        if (node.nodeTag === 'menuline' && attrs.command != null) found.push('registered');
        if (fireAttributes(attrs).length) found.push('fire');
        if (node.nodeTag === 'menuline' && node.value instanceof SourceBag
            && node.value.getNodes().some(child => child.nodeTag === 'menu') && found.length) {
            throw new Error(`menuline '${node.label}': a submenu cannot also execute a command`);
        }
        if (node.nodeTag==='menuline' && attrs.group && found.length) {
            throw new Error(`menuline '${node.label}': a group cannot execute a command`);
        }
        if (found.length > 1) {
            throw new Error(`${node.nodeTag} '${node.label}': ${found.join(' and ')} together; a button has one click mechanism`);
        }
        if(!found.length && node.nodeTag==='menuline' && !attrs.group && this.actionOwner &&
           !(node.value instanceof SourceBag && node.value.getNodes().some(n=>n.nodeTag==='menu'))) return 'action';
        return found[0] ?? null;
    }

    /** Check the mechanism, apply R3's `type`, then listen to `click`. */
    attach() {
        this.refresh();
        this.element.activateCommand = event => this.onClick(event);
        this.element.attachCommand();
        this.element.addEventListener('click', this);
    }

    /**
     * The Source of the button changed (its attributes, a child inserted): the mechanism is checked
     * again, so an ambiguity raises now, and a button that gained a mechanism gets `type="button"`.
     */
    refresh() {
        if (this.node.nodeTag === 'menuline') {
            const command = this.node.getAttr('command');
            const definition = command ? this.binding.runtime.gramlot.commands.get(command) : null;
            this.element.setCommandDefinition(definition, this.node.label);
            if (command && !definition && this.#warnedCommand !== command) {
                console.warn(`Unknown command '${command}' in menu '${this.node.parentNode?.label}', entry '${this.node.label}'`);
                this.#warnedCommand = command;
            }
        }
        for (const activation of this.#activations) if (!activation.current()) activation.cancel();
        const mechanism = this.mechanism;
        if (mechanism && this.node.getAttr('type') == null && this.element.getAttribute('type') !== 'button') {
            this.element.setAttribute('type', 'button');
        }
    }

    detach() {
        this.element.removeEventListener('click', this);
        this.element.releaseCommand();
        delete this.element.activateCommand;
        this.#cancelDelay?.();
        for (const activation of this.#activations) { activation.cancel(); activation.release(); }
        this.#activations.clear();
    }

    handleEvent(event) {
        this.onClick(event);
    }

    /**
     * One click: nothing on a closed node (R12) or without a mechanism; `stopPropagation` (R3); a
     * disabled button counts nothing and runs nothing (legacy early return); then the counter and
     * the mechanism. Without `_delay`, the click blocks the button for 200 ms, as legacy
     * `'*pendingclick*'`; a `dataRpc` child keeps it blocked until its request returns (#192). A blocked
     * click stops here. An error
     * propagates from the listener.
     */
    onClick(event) {
        if (this.binding.closed) return;
        if (this.element.disabled) {
            // A blocked button keeps the focus (#192): the click stops here, before the author listeners.
            if (this.#blocking) this.element.stopBlockedClick(event);
            return;
        }
        const target = this.element.commandTarget(event);
        if (target === null) return;
        if (target !== this.element) {
            event.stopPropagation();
            return target.activateCommand(event);
        }
        const rowActions = this.element.closest('gramlot-row-actions');
        let rowContext = rowActions ? rowActions.getRowContext() : null;
        if (rowActions && rowContext === null) return;
        const menu=this.element.menuOwner?.menuBinding;
        const context=menu?.context;
        if (context && this.mechanism === 'action') rowContext={...rowContext,...context};
        if (!this.element.prepareCommand(event)) return;
        if (menu) {
            const target=context?.ctxTargetSourceNode ?? menu.node;
            const attrs=this.node.getAttr();
            const selections=new Map();
            for(let parent=menu.node;parent && ['menu','menuline'].includes(parent.nodeTag);parent=parent.parentNode) {
                for(const [key,path] of Object.entries(parent.getAttr())) {
                    if((key==='selected'||key.startsWith('selected_')) && !selections.has(key)) selections.set(key,path);
                }
            }
            for (const [key,path] of selections) {
                if (key==='selected') target.setRelativeData(path,attrs.code ?? this.node.label);
                if (key.startsWith('selected_')) target.setRelativeData(path,attrs[key.slice(9)] ?? attrs.parameters?.[key.slice(9)]);
            }
        }
        const mechanism = this.mechanism;
        if (!mechanism) return;
        event.stopPropagation();
        if (this.element.disabled) return;
        const activation = mechanism === 'registered' ? captureCommand(this.binding, event) : null;
        if (mechanism === 'registered' && !activation) return;
        if (activation) this.#activations.add(activation);
        const counter = this.binding.countClick();
        // Legacy reads inherited _delay. An explicit zero overrides an ancestor's delay.
        let owner = this.node;
        while (owner && owner.getAttr('_delay') == null) owner = owner.parentNode;
        const delay = owner ? owner.rootBuilder.runtimeValues(owner)[1]._delay : 0;
        if (delay > 0) {
            const count = this.#pendingCount + 1;
            this.#cancelDelay?.();
            this.#pendingCount = count;
            const timer = setTimeout(() => {
                release();
                this.#cancelDelay = null;
                this.#pendingCount = 0;
                this.#execute(event, count, activation, rowContext);
            }, delay);
            const release = this.binding.track(() => this.#cancelDelay?.());
            this.#cancelDelay = () => {
                clearTimeout(timer);
                if (activation) { activation.cancel(); activation.release(); this.#activations.delete(activation); }
                release();
                this.#cancelDelay = null;
                this.#pendingCount = 0;
            };
            return;
        }
        this.#cancelDelay?.();
        const result = this.#execute(event, counter, activation, rowContext);
        if (this.#blocking && !this.binding.closed) this.#blockFor(PENDING_CLICK_MS);
        return result;
    }

    /** Whether the button is disabled by its Source: the block of a click (#192) does not count. */
    get #disabled() {
        return this.#blocking ? Boolean(this.element.parameters.disabled) : this.element.disabled;
    }

    /** Whether a click blocks the button (#192): every command element but a menuline, which closes its menu. */
    get #blocking() {
        return this.node.nodeTag !== 'menuline';
    }

    /** Disable the button for `ms` milliseconds; the removal of the node ends the block. */
    #blockFor(ms) {
        const release = this.element.blockCommand();
        const timer = setTimeout(() => { untrack(); release(); }, ms);
        const untrack = this.binding.track(() => { clearTimeout(timer); release(); });
    }

    /** Disable the button until `result`, the promise of a `dataRpc` call, settles; its rejection stays unhandled. */
    #blockUntil(result) {
        const release = this.element.blockCommand();
        result.then(release, error => { release(); throw error; });
    }

    async #executeRegistered(activation) {
        try {
            if (!activation.current()) return;
            const ask = this.node.getAttr('ask'), dialog = this.binding.runtime.askDialog;
            const keywords = {...activation.message.parameters};
            if (ask && dialog.required(this.binding, ask, keywords, 'ask')) {
                const result = await dialog.show(this.binding, ask, keywords);
                if (result === null) return;
            }
            activation.deliver();
        } finally {
            activation.release(); this.#activations.delete(activation);
        }
    }

    /** Deliver the last event once; arguments are read when the mechanism executes. */
    #execute(event, counter, activation = null, rowContext = null) {
        if (activation) return this.#executeRegistered(activation);
        if (this.binding.closed || this.element.disabled) return;
        const mechanism = this.mechanism;
        if (!mechanism) return;
        const node = this.node;
        const modifiers = eventToString(event);
        if (mechanism === 'controller') {
            const controller = this.controllers[0];
            const provider = this.binding.runtime.bindingFor(controller)?.providers[0];
            const result = provider?.invoke({kind: 'click', event, counter, rowContext});
            // A `dataRpc` child keeps the button disabled until its request returns (#192).
            if (this.#blocking && controller.nodeTag === 'dataRpc' && result) this.#blockUntil(result);
        } else if (mechanism === 'action') {
            const read = () => {
                const [, attrs] = node.rootBuilder.runtimeValues(node);
                const authored = Object.fromEntries(Object.entries(attrs).filter(([name]) => name !== 'ask'));
                return {...this.binding.runtime.renderer.references.resolveArguments(authored), ...rowContext, event, _counter: counter, modifiers};
            };
            const execute = result => {
                if (this.binding.closed || this.#disabled || result === null) return;
                const values = {...read(), ...result};
                if (result) values._askResult = result;
                const owner=this.actionOwner;
                invokeHook(this.binding.runtime, owner, 'action', owner.getAttr('action'), values);
            };
            const ask = node.getAttr('ask');
            const askDialog = this.binding.runtime.askDialog;
            if (ask && askDialog.required(this.binding, ask, read(), 'ask')) {
                return askDialog.show(this.binding, ask, read()).then(execute);
            }
            execute(undefined);
        } else {
            const attributes = {modifier: modifiers, _counter: counter};
            // `fire` wins over the `fire_*` of the same button, as the legacy chain.
            const fire = node.getAttr('fire');
            if (fire != null) {
                node.FIRE(fire, modifiers || true, attributes);
                return;
            }
            // A recipient that removes the button stops the remaining `fire_*` (R12).
            for (const [name, path] of fireAttributes(node.getAttr())) {
                if (this.binding.closed) return;
                node.FIRE(path, name.slice('fire_'.length), attributes);
            }
        }
    }
}

/** The `fire` and `fire_*` attributes of `attrs` with a value, in attribute order. */
function fireAttributes(attrs) {
    return Object.entries(attrs ?? {}).filter(([name, value]) => value != null
        && (name === 'fire' || name.startsWith('fire_')));
}

/** The modifier keys of `event`, as legacy `eventToString` (`gnrlang.js`): 'Shift', 'CtrlAlt', …, or ''. */
function eventToString(event) {
    return ['shift', 'ctrl', 'alt', 'meta']
        .filter(key => event[`${key}Key`])
        .map(key => key[0].toUpperCase() + key.slice(1))
        .join('');
}
