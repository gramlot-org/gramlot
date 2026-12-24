/** External controls for one Stack. Selection, lifecycle and closing belong to the Stack. */
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {commandFrame} from '../view/menu-command.js';
import {renderIcon} from '../icons.js';

function stackFor(node, {stack, stackNodeId}) {
    const runtime = node.rootBuilder.binding, dom = runtime.gramlot.dom;
    if (stack != null && stackNodeId != null) throw new TypeError('Choose stack or stackNodeId');
    let target;
    if (stack != null) target = dom.reference(stack);
    else if (stackNodeId != null) target = runtime.nodeIds.get(stackNodeId);
    else {
        const center = commandFrame(node)?.value.getNodes().find(n => n.getAttr('region') === 'center');
        const choices = center?.nodeTag === 'stackContainer' ? [center] :
            center?.value?.getNodes().filter(n => n.nodeTag === 'stackContainer') ?? [];
        if (choices.length !== 1) throw new Error('stackButtons requires one central Stack or an explicit target');
        target = choices[0];
    }
    if (target?.nodeTag !== 'stackContainer') throw new TypeError('stackButtons requires a stackContainer');
    return dom.getDomNode(target);
}

export const StackButtons = defineComponent({
    name:'stackButtons', tag:'gramlot-stack-buttons', base:Container, sourceContext:true,
    parameters:{
        stack:{annotation:{kind:'any'}, nullable:true, default:null},
        stackNodeId:{dtype:'T', nullable:true, default:null, binding:'read'}
    },
    examples:[{
        title:'Switch pages from outside a Stack',
        build(pane) {
            const pages = pane.stackContainer({height:'8rem'});
            pages.contentPane({title:'Summary',pageName:'summary'}).p('Summary');
            pages.contentPane({title:'Notes',pageName:'notes'}).p('Notes');
            pane.stackButtons({stack:pages});
        }
    }],
    implementation: Base => class extends Base {
        #context;
        #stack;
        #scheduled = false;
        #entries = new Map();
        constructor() {
            super();
            this.control.replaceChildren();
            this.control.setAttribute('role','group');
            const style = this.ownerDocument.createElement('style');
            style.textContent = `
                :host{display:inline-flex;max-inline-size:100%}
                .control-box{display:flex;align-items:center;overflow:auto;gap:.2em;padding:2px}
                .entry{display:inline-flex;align-items:stretch;border-radius:var(--gramlot-sys-shape-corner-full,2em)}
                .entry[hidden],[hidden]{display:none}
                .entry:has([aria-pressed=true]){background:var(--gramlot-color-primary,Highlight);color:var(--gramlot-color-primary-button-ink,HighlightText)}
                button{font:inherit;color:inherit;cursor:pointer;background:transparent;border:0;
                    padding:.34em .8em;white-space:nowrap;display:inline-flex;gap:.35em;align-items:center;border-radius:inherit}
                button:disabled{opacity:.5;cursor:default}
                button:enabled:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
                button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
                .close{padding-inline:.38em .6em}
                .icon{display:inline-flex;align-items:center}
            `;
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() { this.#schedule(); }
        disconnectedCallback() { this.#detach(); }
        stackDisconnected() {
            this.#detach();
            if (this.isConnected) this.#schedule();
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            this.#schedule();
            return rest;
        }
        #detach() {
            this.#stack?.detachButtons(this);
            this.#stack = null;
            this.#entries.clear();
            this.control.replaceChildren();
        }
        #schedule() {
            if (this.#scheduled) return;
            this.#scheduled = true;
            queueMicrotask(() => {
                this.#scheduled = false;
                if (!this.isConnected) return;
                try {
                    const stack = stackFor(this.#context.sourceNode, this.parameters);
                    if (stack === this.#stack) return;
                    this.#detach();
                    this.#stack = stack;
                    stack.attachButtons(this);
                } catch (error) {
                    this.#detach();
                    this.#context.reportError(error);
                }
            });
        }
        #entry(record) {
            const make = tag => this.ownerDocument.createElement(tag);
            const root = make('span'), button = make('button'), icon = make('span'), caption = make('span'), close = make('button');
            root.className = 'entry';
            button.type = close.type = 'button';
            icon.className = 'icon';
            close.className = 'close';
            close.textContent = '×';
            button.append(icon, caption);
            root.append(button, close);
            button.addEventListener('click', () => {
                if (this.#stack.allowSelection(record)) this.#stack.selectPanel(record);
            });
            close.addEventListener('click', () => {
                this.#stack.closePanel(record).catch(error => this.#context.reportError(error));
            });
            return {root, button, icon, caption, close, attrs:{}};
        }
        renderButtons(records, selected) {
            const live = new Set(records.filter(r => r.config.title));
            for (const [record, entry] of this.#entries) {
                if (live.has(record)) continue;
                entry.root.remove();
                this.#entries.delete(record);
            }
            let index = 0;
            for (const record of live) {
                const {title, iconTitle, hidden, disabled, closable, buttonAttrs} = record.config;
                const entry = this.#entries.get(record) ?? this.#entry(record);
                const {root, button, icon, caption, close} = entry;
                this.#entries.set(record, entry);
                root.hidden = hidden;
                button.disabled = disabled || record.config.buttonDisabled || (record !== selected && !this.#stack.allowSelection(record));
                button.title = title;
                button.setAttribute('aria-label', title);
                button.setAttribute('aria-pressed', String(record === selected));
                for (const key of Object.keys(entry.attrs)) if (!(key in buttonAttrs)) caption.removeAttribute(key);
                for (const [key, value] of Object.entries(buttonAttrs)) {
                    if (value == null) caption.removeAttribute(key);
                    else caption.setAttribute(key, String(value));
                }
                entry.attrs = buttonAttrs;
                caption.textContent = iconTitle ? '' : title;
                icon.hidden = !iconTitle;
                renderIcon(this, icon, iconTitle || '');
                close.hidden = !closable;
                close.disabled = disabled;
                close.setAttribute('aria-label', 'Close ' + title);
                if (this.control.children[index] !== root) this.control.insertBefore(root, this.control.children[index] ?? null);
                index++;
            }
        }
    }
});
