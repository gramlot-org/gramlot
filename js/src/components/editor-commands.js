/**
 * Toolbar commands of one editor canvas. The canvas is the target of its frame (GC-350 §020):
 * it subscribes to the command topics on its own Source node and writes the state of every
 * menuline of its namespace in the frame (`checked`, `disabled`), in every region and bar.
 */
import {commandFrame} from '../view/menu-command.js';
import {SourceBag} from '@genrojs/builders';

export class EditorCommands {
    #context;
    #namespace;
    #handlers;
    #handles = [];

    /**
     * `context` is the canvas source context. `namespace` is the command group of the editor.
     * `handlers` maps each command name to a function that receives the command message.
     */
    constructor(context, namespace, handlers) {
        this.#context = context;
        this.#namespace = namespace;
        this.#handlers = handlers;
    }

    get source() { return this.#context.sourceNode; }
    get runtime() { return this.source.rootBuilder.binding; }
    get namespace() { return this.#namespace; }

    connect() {
        if (this.#handles.length) return;
        const subscriptions = this.runtime.subscriptions;
        for (const [topic, handler] of Object.entries(this.#handlers)) {
            this.#handles.push(subscriptions.subscribe(subscriptions.topicFor(this.source, topic), async message => {
                try { await handler(message); } catch (error) { this.#context.reportError(error, 'Editor command'); }
            }));
        }
    }

    disconnect() {
        for (const handle of this.#handles) this.runtime.subscriptions.unsubscribe(handle);
        this.#handles = [];
    }

    /** The menulines of this namespace in the canvas frame. Nested frames have their own target. */
    lines() {
        const frame = commandFrame(this.source), prefix = `${this.#namespace}:`, lines = [];
        const visit = node => {
            if (node.nodeTag === 'menuline' && String(node.getAttr('command') ?? '').startsWith(prefix)) lines.push(node);
            if (node.staticValue instanceof SourceBag) for (const child of node.staticValue.getNodes()) {
                if (child.nodeTag !== 'framePane') visit(child);
            }
        };
        if (frame?.staticValue instanceof SourceBag) for (const child of frame.staticValue.getNodes()) visit(child);
        return lines;
    }

    /**
     * Write the state of each menuline. `stateOf(name, parameters)` gives `{disabled}` and, for a toggle
     * command, `checked`. Only changed attributes are written.
     */
    refresh(stateOf) {
        const prefix = `${this.#namespace}:`;
        for (const line of this.lines()) {
            const state = stateOf(line.getAttr('command').slice(prefix.length), line.getAttr('parameters') ?? {});
            const changed = Object.fromEntries(Object.entries(state).filter(([name, value]) => line.getAttr(name) !== value));
            if (Object.keys(changed).length) line.setAttr(changed);
        }
    }
}
