/** Full-width action rows for the direct nodes of an ordered Data Bag. */
import {Bag} from '@genrojs/bag';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {iconSource, renderIcon} from '../icons.js';
import {randomId} from '../random-id.js';
import {cssVariable} from '../renderer/attributes.js';

// The presentation attributes of an item. Other attributes belong to the application.
const TEXT_FIELDS = ['title', 'description', 'icon', 'icon_color'];

export const NavigationList = defineComponent({
    examples:[{
        title: "Launch a tool",
        build(pane) {
            pane.dataSetter({destination_path:'.tools.editor',value:null,title:'Page editor',
                description:'Change the layout and the text of a page',icon:'edit',icon_color:'#2f6fde'});
            pane.dataSetter({destination_path:'.tools.data',value:null,title:'Data browser',
                description:'Read the tables of the application',icon:'database',icon_color:'#1f8a5b'});
            pane.navigationList({storepath:'.tools',aria_label:'Tools',
                action:"this.SET('.opened', item.getAttr('title'))"});
            pane.p('^.opened');
        }
    },{
        title: "Choose a settings section",
        build(pane) {
            pane.dataSetter({destination_path:'.sections.account',value:null,title:'Account',icon:'user'});
            pane.dataSetter({destination_path:'.sections.language',value:null,title:'Language',
                description:'Text and formats',icon:'settings'});
            pane.navigationList({storepath:'.sections',selectedPath:'^.section',aria_label:'Settings'});
            pane.p('^.section');
        }
    }],
    name: 'navigationList', tag: 'gramlot-navigation-list', base: Container, sourceContext: true,
    parameters: {
        storepath: {dtype: 'T', required: true},
        selectedPath: {dtype: 'T', nullable: true, default: null, binding: 'twoWay'},
        action: {dtype: 'T', nullable: true},
    },
    implementation: Base => class extends Base {
        #context;
        #scheduled = false;
        // The rows by item label, so that a Data change keeps the row elements and the focus.
        #rows = new Map();
        constructor() {
            super();
            const doc = this.ownerDocument;
            this.list = doc.createElement('ul');
            // Safari removes the list role from a list without markers.
            this.list.setAttribute('role', 'list');
            this.control.replaceChildren(this.list);
            const style = doc.createElement('style');
            style.textContent = `
                :host([hidden]){display:none}
                ul{--_inset:12px;--_tile:40px;--_text:var(--_inset);list-style:none;margin:0;padding:0}
                ul.with-icons{--_text:calc(var(--_inset) * 2 + var(--_tile))}
                li{position:relative}
                li+li::before{content:"";position:absolute;inset-block-start:0;inset-inline:var(--_text) var(--_inset);pointer-events:none;
                    border-top:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder))}
                .row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:var(--_inset);
                    width:100%;min-height:max(44px,var(--gramlot-touch-target,0px));margin:0;padding:10px var(--_inset);border:0;
                    border-radius:var(--gramlot-radius-sm,4px);background:transparent;color:inherit;font:inherit;text-align:start;cursor:pointer}
                .with-icons .row{grid-template-columns:var(--_tile) minmax(0,1fr) auto}
                .tile{display:none;place-items:center;width:var(--_tile);height:var(--_tile);
                    border-radius:var(--gramlot-sys-shape-corner-medium,12px);
                    background:color-mix(in srgb,var(--_accent) 16%,transparent);
                    --_accent:var(--gramlot-color-primary,Highlight);--gramlot-icon-size:22px;--gramlot-icon-original:hidden;
                    --gramlot-icon-color:color-mix(in srgb,var(--_accent) 75%,var(--gramlot-ink,CanvasText))}
                .with-icons .tile{display:grid}
                .tile.no-icon{visibility:hidden}
                .text{min-width:0;overflow-wrap:anywhere}
                .title,.description{display:block}
                .title{font-weight:var(--gramlot-sys-typescale-title-small-weight,500);line-height:1.35}
                .description{margin-block-start:2px;color:var(--gramlot-text-secondary,GrayText);
                    font-size:var(--gramlot-sys-typescale-body-small-size,12px);line-height:1.4}
                .description[hidden]{display:none}
                .chevron{width:18px;height:18px;background:currentColor;opacity:.6;pointer-events:none;
                    mask:url("${iconSource(this, 'next')}") center/contain no-repeat}
                :host(:dir(rtl)) .chevron{transform:scaleX(-1)}
                .row:hover{background-image:linear-gradient(color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent) 0 100%)}
                .row:active{background-image:linear-gradient(color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-pressed-state-layer-opacity,.10)),transparent) 0 100%)}
                .row:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
                .row[aria-current=true]{background-color:var(--gramlot-comp-list-list-item-selected-container-color,var(--gramlot-color-secondary-bg,Highlight));
                    color:var(--gramlot-comp-list-list-item-selected-label-text-color,var(--gramlot-color-secondary-bg-ink,HighlightText))}
                .row[aria-current=true] .description{color:inherit}
                @media(forced-colors:active){
                    .tile{border:1px solid currentColor;--gramlot-icon-color:currentColor}
                    .tile .icon>span,.chevron{forced-color-adjust:none}
                    .row[aria-current=true]{forced-color-adjust:none;background:Highlight;color:HighlightText}
                }`;
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() { this.#schedule(); }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            if (attrs['aria-label'] != null) this.list.setAttribute('aria-label', attrs['aria-label']);
            else this.list.removeAttribute('aria-label');
            this.#schedule();
            return rest;
        }
        focus(options) {
            const row = this.list.querySelector('.row[aria-current=true]') ?? this.list.querySelector('.row');
            row?.focus(options);
        }
        /** The store, read from its address at each use. No value at the address is an empty list. */
        #store() {
            const store = this.#context.getStaticData(this.#context.attrDatapath('storepath'));
            if (store != null && !(store instanceof Bag)) throw new TypeError('navigationList storepath must resolve to a Bag');
            return store;
        }
        #schedule() {
            if (this.#scheduled) return;
            this.#scheduled = true;
            queueMicrotask(() => {
                this.#scheduled = false;
                if (!this.isConnected) return;
                try { this.#render(this.#store()?.getNodes() ?? []); }
                catch (error) { this.#context.reportError(error, 'Navigation list'); }
            });
        }
        #fields(item) {
            const fields = Object.fromEntries(TEXT_FIELDS.map(name => [name, item.getAttr(name) ?? '']));
            for (const [name, value] of Object.entries(fields)) {
                if (typeof value !== 'string') throw new TypeError(`navigationList item '${item.label}': ${name} must be text`);
            }
            if (!fields.title) throw new TypeError(`navigationList item '${item.label}' requires a title`);
            return fields;
        }
        #row(path) {
            const doc = this.ownerDocument, id = randomId();
            const make = (tag, name) => {
                const element = doc.createElement(tag);
                if (name) element.className = name;
                return element;
            };
            const root = make('li'), button = make('button', 'row'), tile = make('span', 'tile'), icon = make('span', 'icon');
            const text = make('span', 'text'), title = make('span', 'title'), description = make('span', 'description');
            const chevron = make('span', 'chevron');
            button.type = 'button';
            button.dataset.path = path;
            title.id = `title-${id}`;
            description.id = `description-${id}`;
            button.setAttribute('aria-labelledby', title.id);
            tile.setAttribute('aria-hidden', 'true');
            chevron.setAttribute('aria-hidden', 'true');
            tile.append(icon);
            text.append(title, description);
            button.append(tile, text, chevron);
            root.append(button);
            button.addEventListener('click', event => this.#activate(path, event));
            // A held Enter key repeats the native click. One key press is one activation.
            button.addEventListener('keydown', event => {
                if (event.key === 'Enter' && event.repeat) event.preventDefault();
            });
            return {root, button, tile, icon, title, description};
        }
        #activate(path, event) {
            const item = this.#store()?.getNode(path);
            if (!item) return;
            this.#context.writeParameter('selectedPath', path);
            // The selection can remove the list: a removed control runs nothing.
            if (this.parameters.action && this.isConnected) this.#context.invokeAction({item, path, event});
        }
        #render(items) {
            const records = items.map(item => [item.label, this.#fields(item)]);
            const focused = this.shadowRoot.activeElement;
            const labels = new Set(records.map(([label]) => label));
            for (const [label, row] of this.#rows) if (!labels.has(label)) {
                row.root.remove();
                this.#rows.delete(label);
            }
            this.list.classList.toggle('with-icons', records.some(([, fields]) => fields.icon));
            for (const [index, [label, fields]] of records.entries()) {
                const row = this.#rows.get(label) ?? this.#row(label);
                this.#rows.set(label, row);
                row.title.textContent = fields.title;
                row.description.textContent = fields.description;
                row.description.hidden = !fields.description;
                if (fields.description) row.button.setAttribute('aria-describedby', row.description.id);
                else row.button.removeAttribute('aria-describedby');
                row.tile.classList.toggle('no-icon', !fields.icon);
                if (fields.icon_color) row.tile.style.setProperty('--_accent', cssVariable(fields.icon_color));
                else row.tile.style.removeProperty('--_accent');
                renderIcon(this, row.icon, fields.icon);
                if (label === this.parameters.selectedPath) row.button.setAttribute('aria-current', 'true');
                else row.button.removeAttribute('aria-current');
                const present = this.list.children[index];
                if (present !== row.root) this.list.insertBefore(row.root, present ?? null);
            }
            // A moved row loses the focus.
            if (focused?.isConnected && this.shadowRoot.activeElement !== focused) focused.focus({preventScroll:true});
        }
    }
});
