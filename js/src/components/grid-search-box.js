import {gridText} from './grid-messages.js';
import {applyTextInputDefaults} from '../text-input-defaults.js';
import {defineComponent} from './registry.js';
import {Labelbox} from './labelbox.js';
import {Container} from './container.js';
import {gridSearch, searchColumns} from './grid-search.js';
import {searchControls, searchIcon} from './search-field.js';
import {positionPopup} from './popup.js';
import {gridSearchStyles, gridSearchLabelStyle} from './grid-search-styles.js';

/** FrameGrid's search slot. The collection view owns the accepted filter. */
export const SearchBox = defineComponent({
    examples:[{
        title: "Filter inventory rows",
        build(pane) {
            for (const [key,title,count] of [['a','Postcards',12],['b','Letters',7]]) {
                pane.dataSetter({destination_path:'.rows.'+key+'.title',value:title});
                pane.dataSetter({destination_path:'.rows.'+key+'.count',value:count});
            }
            const frame = pane.frameGrid({storepath:'.rows',rowMode:'values',height:'180px'});
            frame.toolbar.menuline({group:true}).searchBox({searchOn:'Item:title'});
            frame.grid.struct().column({field:'title',name:'Item'});
        }
    }],
    name:'searchBox', tag:'gramlot-search-box', base:Container, sourceContext:true, mixins:[Labelbox],
    parameters:{lbl_position:{dtype:'T',default:'L',binding:'read'},searchLiteral:{dtype:'B',default:false,binding:'read'},searchHelp:{dtype:'B',default:false,binding:'read'},searchOn:{dtype:['B','T'], default:true, binding:'read'},
        searchTime:{dtype:'R', nullable:true, default:null, binding:'write'}},
    implementation:Base => class extends Base {
        #context; #grid; #release; #releaseView; #view; #timer = null;
        #input; #error; #info; #help; #helpText; #filterSignature;
        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = gridSearchStyles;
            const {lens, clear} = searchControls(doc,gridText(this.ownerDocument, 'Clear filter'));
            this.#input = doc.createElement('input'); this.#input.type = 'text'; applyTextInputDefaults(this.#input); this.#input.setAttribute('role','searchbox'); this.#input.setAttribute('aria-label',gridText(this.ownerDocument, 'Filter rows'));
            this.#input.setAttribute('aria-describedby','search-error');
            this.#input.placeholder = ' ';
            this.#error = doc.createElement('span'); this.#error.id = 'search-error'; this.#error.className = 'error'; this.#error.setAttribute('role','alert');
            const entry = doc.createElement('span'); entry.className = 'search-entry';
            const info = this.#info = doc.createElement('button'); info.type = 'button'; info.className = 'info'; info.hidden = true;
            info.setAttribute('aria-label',gridText(this.ownerDocument, 'Search instructions')); info.title = gridText(this.ownerDocument, 'Search instructions');
            info.setAttribute('aria-haspopup','dialog'); info.setAttribute('aria-expanded','false'); info.setAttribute('aria-controls','search-help');
            info.append(searchIcon(doc,'M21 12A9 9 0 1 1 3 12A9 9 0 0 1 21 12M12 11V17M12 7V7.1'));
            const help = this.#help = doc.createElement('div'); help.id = 'search-help'; help.className = 'search-help';
            help.setAttribute('popover','auto'); help.setAttribute('role','dialog'); help.setAttribute('aria-label',gridText(this.ownerDocument, 'Search instructions'));
            const heading = doc.createElement('strong'); heading.textContent = gridText(this.ownerDocument, 'Search instructions');
            this.#helpText = doc.createElement('p');
            const common = doc.createElement('p'); common.textContent = gridText(this.ownerDocument, 'Clear with × or Escape. Changing column clears the query. An incomplete expression keeps the last valid result.');
            help.append(heading,this.#helpText,common); this.shadowRoot.append(help);
            info.addEventListener('click', () => {
                if (help.matches(':popover-open')) help.hidePopover();
                else {help.showPopover(); positionPopup(help,info,{align:'end'});}
            });
            help.addEventListener('toggle', () => info.setAttribute('aria-expanded',String(help.matches(':popover-open'))));
            entry.append(lens,this.#input,clear,info);
            this.control.replaceChildren(entry,this.#error);
            this.shadowRoot.append(style);
            this.#input.addEventListener('input', () => {
                this.#cancel(); this.#timer = doc.defaultView.setTimeout(() => { this.#timer = null; this.#apply(); },100);
            });
            this.#input.addEventListener('keydown', event => {
                if (event.isComposing) return;
                if (event.key === 'Enter') { event.preventDefault(); this.#cancel(); this.#apply(); }
                if (event.key === 'Escape') { event.preventDefault(); this.#clear(); }
            });
            clear.addEventListener('click', () => {this.#clear(); this.#input.focus();});
        }
        setLabelbox(layout) {
            super.setLabelbox(layout);
            layout.box.classList.add('gramlot-search-labelbox');
            const style = this.ownerDocument.createElement('style');
            style.textContent = gridSearchLabelStyle;
            layout.box.prepend(style);
        }
        focus(options) { this.#input.focus(options); }
        clear() { this.#clear(); }
        setSourceContext(context) {
            this.#context = context;
            const target = context.frameRecipient();
            if (target?.nodeTag !== 'grid') throw new TypeError('searchBox requires a FrameGrid target');
            this.#grid = gridSearch(target);
        }
        projectAttributes(attrs, adapt) {
            const previous = this.parameters?.lbl_value;
            const rest = super.projectAttributes(attrs, adapt);
            const wasVisible = !this.#info.hidden;
            this.#info.hidden = !this.parameters.searchHelp;
            if (wasVisible && this.#info.hidden && this.#help.matches(':popover-open')) this.#help.hidePopover();
            if (this.isConnected) {
                this.#configure();
                if (previous != null && previous !== this.parameters.lbl_value
                    && this.#view?.filter?.columns.join('+') !== this.parameters.lbl_value) this.#clear();
            }
            return rest;
        }
        connectedCallback() {
            this.#release = this.#grid.subscribe(() => this.#configure());
            this.#configure();
        }
        disconnectedCallback() {
            this.#cancel(); this.#release?.(); this.#releaseView?.(); this.#release = this.#releaseView = null;
        }
        #cancel() { if (this.#timer !== null) this.ownerDocument.defaultView.clearTimeout(this.#timer); this.#timer = null; }
        #configure() {
            try { this.#update(); }
            catch (error) { this.#input.disabled = true; this.#error.textContent = gridText(this.ownerDocument, 'Could not configure the search.'); }
        }
        #update() {
            if (!this.#grid.view) return;
            if (this.#view !== this.#grid.view || !this.#releaseView) {
                this.#cancel(); this.#releaseView?.(); this.#view = this.#grid.view;
                this.#filterSignature = undefined;
                this.#releaseView = this.#view.subscribe(() => this.#sync());
            }
            const options = searchColumns(this.parameters.searchOn, this.#grid.columns, gridText(this.ownerDocument, 'All columns'));
            const node = this.#context.sourceNode;
            const values = options.map(({field,name}) => `${field}:${name}`).join(',');
            const value = options.some(option => option.field === this.parameters.lbl_value)
                ? this.parameters.lbl_value : options[0]?.field ?? '';
            if (node.getAttr('lbl_values') !== values) node.setAttr({lbl_values:values});
            if (this.parameters.lbl_value !== value) this.box.labelbox.choose(value);
            this.#input.disabled = !options.length;
            this.#sync(); this.#hint();
        }
        #sync() {
            const filter = this.#view.filter;
            // Uncommitted drafts (including errors) survive unrelated row notifications.
            const signature = JSON.stringify(filter);
            if (this.#filterSignature === signature) return;
            this.#filterSignature = signature;
            this.#cancel(); this.#input.value = filter?.value ?? '';
            if (filter && this.parameters.lbl_value !== filter.columns.join('+'))
                this.box.labelbox.choose(filter.columns.join('+'));
            this.#error.textContent = ''; this.#input.removeAttribute('aria-invalid'); this.#hint();
        }
        #dtype() {
            const column = this.#grid.columns.find(column => column.field === this.parameters.lbl_value);
            return ['L','R','N','D'].includes(column?.dtype) ? column.dtype : 'T';
        }
        #hint() {
            const dtype = this.#dtype();
            this.#helpText.textContent = dtype === 'T'
                ? this.parameters.searchLiteral ? gridText(this.ownerDocument, 'Type literal text to find it anywhere. Matching is case-insensitive.') : gridText(this.ownerDocument, 'Type a word to find it anywhere. Text is case-insensitive. You can also use expressions: lamp|desk matches either word; ^lamp matches the start.')
                : dtype === 'D'
                    ? gridText(this.ownerDocument, 'Compare dates: = 2026-10-15, >= 2026-10-15 or < 2026-10-15. ISO dates and your browser’s local date notation are accepted.')
                    : gridText(this.ownerDocument, 'Compare numbers: = 12, > 100, <= 50 or ! 0 (not equal). Decimal punctuation follows your browser locale.');
        }
        #clear() { this.#cancel(); this.#input.value = ''; this.#apply(); this.#hint(); }
        #apply() {
            if (!this.#view) return;
            try {
                const value = this.#input.value;
                const started = performance.now();
                this.#view.applyFilter(value.trim() ? {value, columns:this.parameters.lbl_value.split('+'), dtype:this.#dtype(),
                    ...(this.parameters.searchLiteral ? {literal:true} : {}), locale:this.#context.locale,
                    timeZone:this.#context.timeZone} : null);
                this.#context.writeParameter('searchTime', performance.now() - started);
                this.#error.textContent = ''; this.#input.removeAttribute('aria-invalid');
            } catch (error) {
                this.#error.textContent = gridText(this.ownerDocument, 'Check the filter expression.'); this.#input.setAttribute('aria-invalid','true');
            }
        }
    }
});
