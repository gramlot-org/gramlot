import {searchIcon} from './search-field.js';
import {NativeControl} from './bases.js';
import {parseChoices, choiceText, choiceFailure, InvalidChoice} from './choices.js';
import {choiceFieldStyles} from './choice-field-styles.js';
import {trackChoiceFocus} from '../view/choice-focus.js';
import {positionPopup} from './popup.js';
import {Bag} from '@genrojs/bag';

/** Shared suggestions: constrained controls commit codes; comboBox commits text. */
export function ChoiceEditor(HTMLElement) {
    return class extends NativeControl(HTMLElement) {
        #value;
        #rows = [];
        #candidates;
        #query;
        #filterArgs = {};
        #maxResults;
        #active = -1;
        #generation = 0;
        #opened = false;
        #dirty = false;
        #picked = null;
        #source;
        #separator;
        #cleanup;
        #requestController;
        #resolvingValue = false;
        #searchTimer;
        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = choiceFieldStyles + `
                .choice-clear{position:absolute;inset-block:0;inset-inline-end:calc(1px + var(--gramlot-choice-toggle-width,1.6em));
                    inline-size:24px;min-height:0;padding:0;border:0;background:transparent;color:inherit;cursor:pointer;
                    display:grid;place-items:center}
                /* Keep the click target intact and move only the glyph toward the chevron. */
                .choice-field:has(>.choice-toggle:not([hidden]))>.choice-clear svg{justify-self:end;margin-inline-end:1px}
                .choice-field :is(.choice-clear,.clear) svg.choice-clear-icon{
                    display:block;width:14px;height:14px;border-radius:50%;background:#e2e5e7;
                    stroke:#505960;fill:none;stroke-width:2.5;stroke-linecap:round;pointer-events:none}
                @media(forced-colors:active){.choice-field :is(.choice-clear,.clear) svg.choice-clear-icon{
                    background:ButtonFace;stroke:ButtonText;outline:1px solid ButtonText}}
                .choice-clear:focus-visible{outline:var(--gramlot-focus-thin-outline,1px solid currentColor);outline-offset:-2px}
                .choice-field:not(.search-entry):has(>.choice-toggle[hidden])>input#control{padding-inline-end:.5em}
                .choice-field:has(>.choice-toggle[hidden])>.choice-clear{inset-inline-end:1px}
                .choice-field:has(>.choice-toggle[hidden])>.choice-toggle,
                .choice-clear:disabled,.search-entry>.choice-clear,input:placeholder-shown~.choice-clear{display:none}
                .choice-field:not(.search-entry):has(>.choice-clear:enabled)>input#control:not(:placeholder-shown){
                    padding-inline-end:calc(var(--gramlot-choice-toggle-width,1.6em) + 26px)}
                .choice-field:not(.search-entry):has(>.choice-toggle[hidden]):has(>.choice-clear:enabled)>input#control:not(:placeholder-shown){
                    padding-inline-end:26px}
                .search-state{display:flex;align-items:center;gap:.55em;padding:.35em .55em}
                .search-state.loading::before{content:"";width:.85em;height:.85em;border:2px solid currentColor;
                    border-right-color:transparent;border-radius:50%;animation:choice-spin .75s linear infinite}
                @keyframes choice-spin{to{transform:rotate(1turn)}}
                @media(prefers-reduced-motion:reduce){.search-state.loading::before{animation:none}}
                .option{position:relative} #control{width:100%;padding-right:calc(var(--gramlot-choice-toggle-width,1.6em) + .2em)}

                .choices{min-width:min(var(--gramlot-choice-popup-min-width,0px),var(--gramlot-popup-available-width,100vw));max-width:var(--gramlot-popup-available-width,100vw);position:fixed;inset:auto;margin:0;padding:var(--gramlot-popup-padding,4px);box-sizing:border-box;max-height:min(var(--gramlot-choice-max-height,20rem),var(--gramlot-popup-available-height,100vh));overflow:auto;
                    border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder));border-radius:var(--gramlot-radius-sm,4px);background:var(--gramlot-surface,Canvas);color:var(--gramlot-ink,CanvasText);font:inherit;font-size:var(--gramlot-field-font-size,1em);line-height:1.4;box-shadow:var(--gramlot-shadow,var(--gramlot-sys-elevation-shadow-2,none))}
                .choices[hidden]{display:none} .choice{min-height:var(--gramlot-touch-target,0px);display:flex;align-items:center;padding:var(--gramlot-choice-item-padding,.25em .5em);border-radius:var(--gramlot-radius-sm,4px);cursor:pointer}
                .choice:nth-child(even){background:var(--gramlot-choice-alternate-background,transparent)}
                .choice:hover:not([aria-selected=true]){background:var(--gramlot-choice-hover-background,color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent))}
                .choice-detail{margin-inline-start:var(--gramlot-space-3,.75rem);color:var(--gramlot-text-secondary,GrayText)}
                .choice[aria-selected=true]{background:var(--gramlot-selected,var(--gramlot-color-secondary-bg,Highlight));color:var(--gramlot-color-secondary-bg-ink,HighlightText)}
                .choice[aria-selected=true] .choice-detail{color:inherit}
                :host(:focus-within) .choice[aria-selected=true]{box-shadow:inset 0 0 0 1px var(--gramlot-color-primary,Highlight)}
                @media(forced-colors:active){.choice[aria-selected=true]{forced-color-adjust:none;background:Highlight;color:HighlightText}}`;
            this.toggle = doc.createElement('button');
            this.toggle.className = 'toggle choice-toggle'; this.toggle.type = 'button'; this.toggle.tabIndex = -1;
            this.control.parentElement.classList.add('choice-field');
            trackChoiceFocus(this.control.parentElement);
            this.clearChoice = doc.createElement('button');
            this.clearChoice.type = 'button';
            this.clearChoice.tabIndex = -1;
            this.clearChoice.className = 'choice-clear';
            const clearIcon = searchIcon(doc,'M7 7l10 10M17 7L7 17');
            clearIcon.classList.add('choice-clear-icon');
            this.clearChoice.append(clearIcon);
            this.clearChoice.addEventListener('mousedown', event => event.preventDefault());
            this.clearChoice.addEventListener('click', () => {
                if (this.locked || !this.active || this.parameters.validate_notnull) return;
                this.control.focus({preventScroll:true});
                this.choose({id:null, caption:''});
            });
            this.control.parentElement.append(this.clearChoice, this.toggle);
            this.choices = doc.createElement('div');
            this.choices.id = 'choices'; this.choices.className = 'choices'; this.choices.hidden = true;
            this.choices.setAttribute('role', 'listbox'); this.choices.setAttribute('popover', 'manual');
            this.controlBox.append(style, this.choices);
            this.toggle.addEventListener('mousedown', event => event.preventDefault());
            this.toggle.addEventListener('click', () => {
                if (this.locked) return;
                this.control.focus({preventScroll: true});
                if (this.#opened) this.closeChoices(); else this.search('');
            });
            this.choices.addEventListener('mousedown', event => event.preventDefault());
            this.control.addEventListener('input', event => {
                this.#dirty = true; this.#picked = null;
                if (!event.isComposing) this.scheduleSearch(this.control.value);
            });
            this.control.addEventListener('compositionend', () => this.scheduleSearch(this.control.value));
            this.control.addEventListener('keydown', event => {
                if (event.isComposing || this.locked) return;
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const direction = event.key === 'ArrowDown' ? 1 : -1;
                    if (!this.#opened) this.search('', direction);
                    else this.activate(this.#active < 0 ? (direction > 0 ? 0 : this.#rows.length - 1) : Math.max(0, this.#active + direction));
                } else if (event.key === 'Enter') {
                    event.preventDefault();
                    if (this.constrained && this.#opened && !this.#candidates) return;
                    if (this.#opened && this.#rows[this.#active]) this.choose(this.#rows[this.#active]);
                    else this.commitDraft();
                } else if (event.key === 'Escape') {
                    this.closeChoices(); this.#dirty = false; this.#picked = null;
                    if (this.constrained) this.resolveValue();
                    else { this.control.value = this.#value ?? ''; this.error(''); }
                }
            });
            this.control.addEventListener('blur', () => {
                if (!this.autoHighlight && this.#opened && this.#rows[this.#active]) this.choose(this.#rows[this.#active]);
                else if (this.#dirty) this.commitDraft();
                this.closeChoices();
            });
        }
        createControl() {
            const input = this.ownerDocument.createElement('input'); input.type = 'text';
            input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
            input.setAttribute('aria-controls', 'choices'); input.setAttribute('aria-expanded', 'false');
            return input;
        }
        static get constrained() { return true; }
        get constrained() { return this.constructor.constrained; }
        get revalidateDraftOnSourceChange() { return false; }
        get autoHighlight() { return true; }
        get matchTypedChoice() { return true; }
        get emptyChoice() { return null; }
        get hasChoiceStore() { return false; }
        get choiceSource() { return this.parameters.callback ?? this.parameters.values; }
        get searchDelay() { return 0; }
        textValue(text) { return text; }
        selectionAccepted(row) {}
        selectionResolved(row) {}
        renderChoice(row, item) { item.textContent = row.caption; }
        scheduleSearch(query) {
            this.closeChoices();
            if (!this.searchDelay) return this.search(query);
            this.#searchTimer = setTimeout(() => { this.#searchTimer = null; this.search(query); }, this.searchDelay);
        }
        get commitOnChange() { return this.constrained; }
        get locked() { return this.control.disabled || this.control.readOnly; }
        get active() { return this.isConnected && this.pageContext?.isActive(); }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const {maxResults} = this.parameters;
            if (maxResults != null && (!Number.isInteger(maxResults) || maxResults < 1)) {
                throw new TypeError('maxResults must be a positive integer.');
            }
            const capChanged = this.#maxResults !== maxResults;
            this.#maxResults = maxResults;
            const filterArgs = {};
            for (const key of Object.keys(attrs)) {
                if (!key.startsWith('filter_')) continue;
                filterArgs[key.slice(7)] = attrs[key];
                delete rest[key];
            }
            this.#filterArgs = filterArgs;
            const source = this.choiceSource;
            const changed = source !== this.#source || this.parameters.separator !== this.#separator;
            this.#separator = this.parameters.separator;
            this.#source = source;
            this.toggle.disabled = this.locked;
            this.clearChoice.disabled = this.locked || Boolean(this.parameters.validate_notnull);
            if (!this.control.hasAttribute('placeholder')) this.control.placeholder = '';
            const refreshStore = changed && this.#opened && this.parameters.filter && this.hasChoiceStore;
            if (changed && this.revalidateDraftOnSourceChange) this.#dirty = false;
            if (changed) { this.#rows = []; this.#picked = null; }
            if (changed || this.locked) this.closeChoices({cancelLookup: changed});
            if (refreshStore) this.search(this.#query);
            else if (changed && this.active && !this.#dirty) this.resolveValue();
            else if (this.#opened && this.#candidates && (this.parameters.filter || capChanged)) this.#renderChoices();
            return rest;
        }
        setPageContext(context) {
            super.setPageContext(context);
            this.toggle.setAttribute('aria-label', choiceText(context, 'Show options'));
            this.clearChoice.setAttribute('aria-label', choiceText(context, 'Clear selection'));
            this.resolveValue();
        }
        connectedCallback() { super.connectedCallback(); this.resolveValue(); }
        readControlValue() { return this.#value; }
        writeControlValue(value) {
            if (Object.is(value, this.#value)) return;
            this.#value = value; this.#dirty = false; this.#picked = null;
            this.closeChoices({cancelLookup: true}); this.resolveValue();
        }
        restoreFormDraft(text) {
            this.closeChoices({cancelLookup:true}); this.#dirty = true; this.#picked = null; this.control.value = text;
        }
        restoreFormValue(value) {
            this.#value = value; this.#dirty = false; this.#picked = null;
            this.closeChoices({cancelLookup:true}); this.resolveValue();
        }
        static validationValueCheck() {
            const constrained = this.constrained;
            return (value, original) => {
                if (constrained && value !== original) throw new Error('Validation cannot replace a selected code; update the Data explicitly.');
            };
        }
        static validationSelection(parameters,context) {
            if (!this.constrained) return super.validationSelection(parameters,context);
            return async (value,signal) => {
                if (value == null) return true;
                let rows;
                try {
                    rows = await this.loadChoices(parameters,context,{_id:value},signal);
                } catch (error) {
                    if (signal?.aborted) throw error;
                    throw new Error(choiceFailure(context, error, true));
                }
                return selectionResult(rows.find(row => row.id === value),value,context);
            };
        }
        validationSelection() {
            if (!this.constrained) return super.validationSelection();
            const rows = this.#rows.map(({id,error}) => ({id,error}));
            const picked = this.#picked ? {id:this.#picked.id,error:this.#picked.error} : null;
            return value => {
                const row = picked?.id === value ? picked : rows.find(row => row.id === value);
                return selectionResult(row,value,this.pageContext);
            };
        }
        acceptControlValue() {
            if (!this.#dirty) return this.validateCandidate(this.#value, accepted => this.writeControlValue(accepted));
            const picked = this.#picked ?? (!this.autoHighlight && this.#opened ? this.#rows[this.#active] : null);
            const text = picked && !this.constrained ? picked.caption : this.control.value;
            const matches = picked ? [picked] : this.matchTypedChoice
                ? this.#rows.filter(row => row.caption === text) : [];
            if (this.constrained && text !== '' && matches.length !== 1) {
                this.error(choiceText(this.pageContext, 'Choose a value from the list.')); return {ok: false};
            }
            const value = picked?.id === null ? null
                : this.constrained ? (text === '' ? null : matches[0].id) : this.textValue(text);
            return this.validateCandidate(value, accepted => {
                this.validationValueCheck()(accepted,value);
                this.#value = accepted; this.#dirty = false; this.#picked = null;
                if (accepted == null || !this.constrained) this.control.value = accepted ?? '';
                this.selectionAccepted(matches.length === 1 && accepted === value && matches[0].id !== null ? matches[0] : null);
                if (picked && !this.autoHighlight) this.closeChoices();
            });
        }
        commitDraft() {
            this.closeChoices();
            const Event = this.ownerDocument.defaultView.Event;
            this.control.dispatchEvent(new Event('change', {bubbles: true}));
        }
        choose(row) {
            if (this.locked || !this.active) return;
            if (this.pageContext.form) this.pageContext.formSelectionError(row.error ?? '');
            this.#picked = row; this.#dirty = true; this.control.value = row.id === null ? '' : row.caption;
            this.closeChoices(); this.commitDraft();
        }
        async request(keywords, {selection = false} = {}) {
            this.#requestController?.abort();
            const controller = new AbortController(); this.#requestController = controller;
            this.#resolvingValue = selection || Object.hasOwn(keywords, '_id');
            if (this.pageContext.form && this.#resolvingValue) this.pageContext.formSelectionPending(true);
            const generation = ++this.#generation;
            this.control.setAttribute('aria-busy', 'true'); this.error('');
            let timer;
            try {
                let pending = this.loadChoices(keywords, controller.signal);
                if (!this.#resolvingValue && (this.parameters.select_method || this.parameters.callback)) {
                    // A callback can ignore cancellation. Settle the lookup even then.
                    const cancelled = new Promise((_, reject) => {
                        controller.signal.addEventListener('abort', () => reject(controller.signal.reason), {once:true});
                    });
                    timer = setTimeout(() => controller.abort(), 12000);
                    pending = Promise.race([pending, cancelled]);
                }
                const rows = await pending;
                if (generation !== this.#generation || !this.active) return null;
                return rows;
            } catch (error) {
                if (generation === this.#generation && this.active) {
                    const message = controller.signal.aborted
                        ? choiceText(this.pageContext, 'Search timed out. Type to retry.')
                        : choiceFailure(this.pageContext, error, this.#resolvingValue);
                    this.error(message);
                    if (this.pageContext.form && this.#resolvingValue) this.pageContext.formSelectionError(message);
                }
                return null;
            } finally {
                clearTimeout(timer);
                if (generation === this.#generation) {
                    if (this.pageContext.form && this.#resolvingValue) this.pageContext.formSelectionPending(false);
                    this.#requestController = null; this.#resolvingValue = false; this.control.setAttribute('aria-busy', 'false'); }
            }
        }
        async resolveValue() {
            if (this.#value == null || this.#value === '') {
                if (this.pageContext?.form) { this.pageContext.formSelectionPending(false); this.pageContext.formSelectionError(''); }
                this.control.value = ''; this.error(''); if (this.active) this.selectionResolved(null); return; }
            if (!this.active) return;
            this.control.value = this.#value;
            if (!this.constrained) { this.error(''); this.selectionResolved(null); return; }
            const pending = this.request({_id: this.#value});
            const generation = this.#generation;
            const rows = await pending;
            if (generation !== this.#generation || !this.active) return;
            if (!rows) {
                this.selectionResolved(null);
                if (this.pageContext.form) this.pageContext.formValidate();
                return;
            }
            const row = rows.find(item => item.id === this.#value);
            this.#rows = rows;
            this.control.value = row ? row.caption : this.#value;
            const error = row ? row.error ?? '' : choiceText(this.pageContext, 'Value is not in the list.');
            this.error(error);
            if (this.pageContext.form) { this.pageContext.formSelectionError(error); this.pageContext.formValidate(); }
            this.selectionResolved(row ?? null);
        }
        async search(query, navigation = 0) {
            if (this.locked || !this.active) return;
            this.closeChoices(); this.#rows = [];
            const pending = this.request({_querystring: query});
            const generation = this.#generation;
            if ((this.parameters.select_method || this.parameters.callback) && this.shadowRoot.activeElement === this.control) {
                this.#showSearching();
            }
            const rows = await pending;
            if (generation !== this.#generation) return;
            if (this.locked || !this.active || this.shadowRoot.activeElement !== this.control) {
                this.closeChoices(); return;
            }
            if (!rows) {
                this.closeChoices();
                return;
            }
            this.#candidates = rows;
            this.#query = query;
            try {
                this.#renderChoices(navigation);
            } catch (error) {
                this.closeChoices();
                this.error(choiceFailure(this.pageContext, error, false));
                return;
            }
            if (rows.length && this.parameters.enrich_method) this.#enrich(rows);
        }
        #showSearching() {
            const status = this.ownerDocument.createElement('div');
            status.className = 'search-state loading';
            status.setAttribute('role','status');
            status.textContent = choiceText(this.pageContext, 'Searching…');
            this.choices.replaceChildren(status);
            this.#active = -1;
            this.#showPopup();
        }
        #showPopup() {
            const view = this.ownerDocument.defaultView;
            this.choices.hidden = false;
            if (!this.#opened) this.choices.showPopover();
            this.#opened = true;
            const inset = parseFloat(view.getComputedStyle(this).getPropertyValue('--gramlot-choice-popup-inset') || '2');
            positionPopup(this.choices, this.control, {matchWidth: true, inset});
            this.control.setAttribute('aria-expanded', 'true');
            if (this.#cleanup) return;
            const doc = this.ownerDocument;
            const close = () => this.closeChoices();
            const outside = event => { if (!event.composedPath().includes(this)) close(); };
            const scroll = event => { if (!event.composedPath().includes(this.choices)) close(); };
            doc.addEventListener('pointerdown', outside, true); doc.addEventListener('scroll', scroll, true);
            view.addEventListener('resize', close);
            this.#cleanup = () => {
                doc.removeEventListener('pointerdown', outside, true); doc.removeEventListener('scroll', scroll, true);
                view.removeEventListener('resize', close);
            };
        }
        async #enrich(rows) {
            const controller = new AbortController();
            this.#requestController = controller;
            let details;
            try {
                const keys = rows.map(row => row.record.detailKey);
                const reply = await this.pageContext.remote(this.parameters.enrich_method,
                    {keys: JSON.stringify(keys)}, controller.signal);
                details = new Map(reply.rows.map(row => [row.id, row]));
            } catch {
                if (controller.signal.aborted) return;
                details = new Map();
            }
            if (controller.signal.aborted || this.#candidates !== rows || !this.#opened || !this.active) return;
            this.#requestController = null;
            const active = this.#rows[this.#active]?.id;
            const scroll = this.choices.scrollTop;
            this.#candidates = rows.map(row => {
                const detail = details.get(row.id);
                const record = {...row.record, detailPending:false};
                for (const key of Object.keys(record)) {
                    if (key !== row.captionField && key !== 'id' && key !== 'detailKey' &&
                        record[key] == null) record[key] = detail?.[key] ?? null;
                }
                return {...row,record};
            });
            this.#renderChoices();
            const index = this.#rows.findIndex(row => row.id === active);
            if (index >= 0) { this.activate(index); this.choices.scrollTop = scroll; }
        }
        #renderChoices(navigation = 0) {
            const filter = this.parameters.filter;
            const matches = filter ? this.#candidates.filter(row => {
                const keep = this.pageContext.callLogic(filter, {...this.#filterArgs, record: row.record ?? row});
                if (typeof keep !== 'boolean') throw new TypeError('Choice filter must return a boolean.');
                return keep;
            }) : this.#candidates;
            const rows = this.#maxResults == null ? matches : matches.slice(0, this.#maxResults);
            const emptyChoice = this.emptyChoice;
            this.#rows = emptyChoice ? [emptyChoice, ...rows] : rows;
            const doc = this.ownerDocument;
            this.choices.replaceChildren(...this.#rows.map((row, index) => {
                const item = doc.createElement('div'); item.id = `choice-${index}`;
                item.className = 'choice'; item.setAttribute('role', 'option'); this.renderChoice(row, item);
                item.addEventListener('click', () => this.choose(row)); return item;
            }));
            if (!rows.length) {
                const status = doc.createElement('div');
                status.className = 'search-state';
                status.setAttribute('role', 'status');
                status.textContent = filter && this.#candidates.length
                    ? choiceText(this.pageContext, 'No matches for this filter. Try clearing the filter.')
                    : choiceText(this.pageContext, 'No results');
                this.choices.append(status);
            }
            this.#showPopup();
            const reopening = this.constrained && !this.#dirty && this.#query === '' && this.#value != null;
            this.activate(reopening ? this.#rows.findIndex(row => row.id === this.#value)
                : navigation < 0 ? this.#rows.length - 1 : navigation > 0 ? 0
                : this.autoHighlight && rows.length ? (emptyChoice ? 1 : 0) : -1);
        }
        activate(index) {
            this.#active = this.#rows.length && index >= 0 ? Math.min(index, this.#rows.length - 1) : -1;
            for (const [i, item] of [...this.choices.querySelectorAll(':scope > [role="option"]')].entries()) {
                item.setAttribute('aria-selected', String(i === this.#active));
                if (i === this.#active) item.scrollIntoView({block: 'nearest'});
            }
            if (this.#active < 0) this.control.removeAttribute('aria-activedescendant');
            else this.control.setAttribute('aria-activedescendant', `choice-${this.#active}`);
        }
        closeChoices({cancelLookup = false} = {}) {
            clearTimeout(this.#searchTimer); this.#searchTimer = null;
            // Closing suggestions must not cancel resolution of the selected Data value.
            if (cancelLookup || !this.#resolvingValue) {
                if (this.pageContext?.form && this.#resolvingValue) this.pageContext.formSelectionPending(false);
                this.#requestController?.abort(); this.#requestController = null;
                this.#resolvingValue = false; ++this.#generation;
                this.control.setAttribute('aria-busy', 'false');
            }
            this.#candidates = null;
            this.#cleanup?.(); this.#cleanup = null;
            if (this.#opened) this.choices.hidePopover();
            this.#opened = false; this.choices.hidden = true;
            this.control.setAttribute('aria-expanded', 'false');
            this.control.removeAttribute('aria-activedescendant');
        }
        releaseControl() { this.closeChoices({cancelLookup: true}); }
        disconnectedCallback() { this.releaseControl(); }
    };
}
ChoiceEditor.parameters = {...NativeControl.parameters,
    value: {dtype: 'T', nullable: true, binding: 'twoWay'},
    filter: {dtype: 'T'},
    maxResults: {dtype: 'L', binding: 'read', nullable: true},
    placeholder: {dtype: 'T', qualification: 'intl_str', default: '', target: 'control'}};

export function localChoices(Base) {
    return class extends Base {
        loadChoices(keywords) { return this.constructor.loadChoices(this.parameters,this.pageContext,keywords); }
        static loadChoices(parameters,context,keywords) {
            let rows;
            if (parameters.store != null) {
                if (!(parameters.store instanceof Bag)) throw new TypeError('store must be a Bag');
                if (parameters.values) throw new TypeError('store and values are mutually exclusive');
                const ids = new Set();
                rows = parameters.store.getNodes().map(node => {
                    const id = node.staticValue, caption = node.attr.caption;
                    if (typeof id !== 'string' || !id || typeof caption !== 'string' || ids.has(id)) throw new TypeError('Invalid or duplicate store choice');
                    ids.add(id);
                    return parameters.filter ? {id, caption, record: {...node.attr, id}} : {id, caption};
                });
            } else rows = parseChoices(parameters.values ?? '', parameters.separator);
            return rows.filter(row => Object.hasOwn(keywords, '_id') ? row.id === keywords._id
                : row.caption.toLocaleLowerCase().includes(keywords._querystring.toLocaleLowerCase()));
        }
    };
}
export function callbackChoices(Base) {
    return class extends Base {
        loadChoices(keywords) { return this.constructor.loadChoices(this.parameters,this.pageContext,keywords); }
        static async loadChoices(parameters,context,keywords) {
            const result = await context.callLogic(parameters.callback, keywords);
            if (!result || !Array.isArray(result.rows) || typeof result.identifier !== 'string' || typeof result.caption !== 'string') {
                throw new TypeError('callbackSelect requires {rows, identifier, caption}');
            }
            const ids = new Set();
            return result.rows.map(record => {
                const id = record[result.identifier], caption = record[result.caption];
                if (typeof id !== 'string' || !id || typeof caption !== 'string' || ids.has(id)) throw new InvalidChoice('Invalid or duplicate choice code/caption');
                ids.add(id);
                return parameters.filter ? {id, caption, record} : {id, caption};
            });
        }
    };
}

function selectionResult(row,value,context) {
    if (row?.error) return {errorcode:'condition',message:row.error};
    if (value == null || row) return true;
    return {errorcode:'missing',message:choiceText(context, 'Choose a value from the list.')};
}
