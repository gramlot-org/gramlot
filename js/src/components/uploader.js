import {uploadText, uploadFailure, uploadStatus} from './upload-messages.js';
/** Select or drop files into a shared upload queue. */
import {buttonStyle} from './button-styles.js';
import {Bag} from '@genrojs/bag';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {iconSource} from '../icons.js';
import {UploadEngine, readUploadContext} from './upload-engine.js';

const uploaderStyle = uploadIcon => `
:host{display:block}
button,input{font:inherit}
button{min-block-size:var(--gramlot-touch-target,0px)}
.preview pre{font-family:var(--gramlot-sys-typescale-code-font,monospace)}
.drop{display:grid;justify-items:center;gap:.3rem;padding:1.4rem 1rem;text-align:center;cursor:pointer;
  color:var(--gramlot-ink,inherit);background:var(--gramlot-surface-subtle,transparent);
  border:1.5px dashed var(--gramlot-border-control,#8a8a8a);border-radius:var(--gramlot-radius,4px);
  transition:border-color var(--gramlot-sys-motion-duration-short2,.1s),background-color var(--gramlot-sys-motion-duration-short2,.1s)}
.drop:hover,.drop[data-over]{border-color:var(--gramlot-action,#1a5fb4)}
.drop[data-over]{background:color-mix(in srgb,var(--gramlot-action,Highlight) calc(100% * var(--gramlot-sys-state-dragged-state-layer-opacity,.16)),transparent)}
.drop[aria-disabled=true]{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);cursor:default}
.icon{inline-size:1.9rem;block-size:1.9rem;background:var(--gramlot-text-secondary,currentColor);mask:url(${JSON.stringify(uploadIcon)}) center / contain no-repeat}
.choose{padding:0;border:0;background:none;color:var(--gramlot-action,#1a5fb4);font-weight:var(--gramlot-sys-typescale-emphasized-label-large-weight,700);cursor:pointer;text-decoration:underline;text-underline-offset:.15em}
button:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
.hint{color:var(--gramlot-text-secondary,inherit);font-size:var(--gramlot-sys-typescale-body-small-size,12px)}
.message:empty,.summary:empty,.preview:empty,.files:empty{display:none}
.message{color:var(--gramlot-error,#b13d48)}
.summary{color:var(--gramlot-text-secondary,inherit);font-size:var(--gramlot-sys-typescale-body-small-size,12px)}
.files{display:grid;gap:.4rem;margin:.6rem 0 0;padding:0;list-style:none}
.files li{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:.3rem .8rem;padding:.5rem .7rem;
  background:var(--gramlot-surface,transparent);border:var(--gramlot-border-width,1px) solid var(--gramlot-border,#d0d0d0);border-radius:var(--gramlot-radius,4px)}
.files li[data-selected]{border-color:var(--gramlot-action,#1a5fb4)}
.file{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .6rem;min-inline-size:0}
.name{padding:0;border:0;background:none;color:inherit;font-weight:var(--gramlot-sys-typescale-emphasized-label-large-weight,700);cursor:pointer;text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-inline-size:100%}
.meta{color:var(--gramlot-text-secondary,inherit);font-size:var(--gramlot-sys-typescale-body-small-size,12px)}
.files li[data-state=failed] .meta,.error{color:var(--gramlot-error,#b13d48)}
.files li[data-state=completed] .meta{color:var(--gramlot-success,var(--gramlot-text-secondary,inherit))}
.actions{display:flex;gap:.4rem}
${buttonStyle('.actions button, .start')}
progress{grid-column:1/-1;inline-size:100%;block-size:.3rem;accent-color:var(--gramlot-action,#1a5fb4)}
.error{grid-column:1/-1;font-size:var(--gramlot-sys-typescale-body-small-size,12px)}
.start{justify-self:start}
.preview{margin-block-start:.5rem}`;
function sizeText(bytes, locale) {
    const units = [[1048576, 'MB'], [1024, 'kB']];
    for (const [factor, unit] of units) {
        if (bytes >= factor) return `${(bytes / factor).toLocaleString(locale, {maximumFractionDigits:1})} ${unit}`;
    }
    return `${bytes} bytes`;
}

export const Uploader = defineComponent({
    examples:[{
        title: "Queue a file locally",
        build(pane) {
            pane.dataSetter({destination_path:'.queue',value:new Bag()});
            pane.uploader({storepath:'.queue',operation:'receive',autoUpload:false,manualUpload:false,
                caption:'Choose a sample file'});
        }
    }],
    name:'uploader', tag:'gramlot-uploader', base:Container, sourceContext:true,
    parameters:{operation:{dtype:'T'}, storepath:{dtype:'T'}, contextPath:{dtype:'T',nullable:true,default:null}, accept:{dtype:'T', default:'', binding:'read'},
        multiple:{dtype:'B', default:false, binding:'read'}, autoUpload:{dtype:'B', default:true, binding:'read'},
        manualUpload:{dtype:'B', default:true, binding:'read'},
        disabled:{dtype:'B', default:false, binding:'read'},
        selectedPath:{dtype:'T', nullable:true, default:null, binding:'twoWay'}, onComplete:{dtype:'T', nullable:true, default:null},
        caption:{dtype:'T', qualification:'intl_str', nullable:true, default:null, binding:'read'},
        maxBytes:{dtype:'L', nullable:true, default:null, binding:'read'}},
    implementation: Base => class extends Base {
        #context; #engine; #draining = false; #previewUrl = null; #previewId = null;
        #requestedPath; #selectedPath = null;
        constructor() {
            super();
            this.control.replaceChildren();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = uploaderStyle(iconSource(this, 'upload'));
            this.drop = doc.createElement('div'); this.drop.className = 'drop';
            const icon = doc.createElement('span'); icon.className = 'icon'; icon.setAttribute('aria-hidden', 'true');
            this.lead = doc.createElement('div');
            this.leadText = doc.createElement('span');
            this.chooseButton = doc.createElement('button'); this.chooseButton.type = 'button'; this.chooseButton.className = 'choose';
            this.lead.append(this.leadText, doc.createTextNode(' '), this.chooseButton);
            this.hint = doc.createElement('div'); this.hint.className = 'hint';
            this.input = doc.createElement('input'); this.input.type = 'file'; this.input.hidden = true;
            this.drop.append(icon, this.lead, this.hint, this.input);
            this.startButton = doc.createElement('button'); this.startButton.type = 'button'; this.startButton.className = 'start';
            this.message = doc.createElement('div'); this.message.className = 'message'; this.message.setAttribute('role','status');
            this.summary = doc.createElement('div'); this.summary.className = 'summary';
            this.summary.setAttribute('aria-live', 'polite');
            this.list = doc.createElement('ul'); this.list.className = 'files';
            this.preview = doc.createElement('div'); this.preview.className = 'preview';
            this.control.append(this.drop, this.startButton, this.message, this.summary, this.list, this.preview);
            this.shadowRoot.append(style);
            this.chooseButton.addEventListener('click', event => { event.stopPropagation(); if (!this.parameters?.disabled) this.input.click(); });
            this.drop.addEventListener('click', event => {
                if (event.target !== this.input && !this.parameters?.disabled) this.input.click();
            });
            const over = event => {
                if (!Array.from(event.dataTransfer.types).includes('Files')) return;
                event.preventDefault(); event.stopPropagation();
                event.dataTransfer.dropEffect = this.parameters.disabled ? 'none' : 'copy';
                this.drop.toggleAttribute('data-over', !this.parameters.disabled);
            };
            this.drop.addEventListener('dragenter', over);
            this.drop.addEventListener('dragover', over);
            this.drop.addEventListener('dragleave', event => { if (!this.drop.contains(event.relatedTarget)) delete this.drop.dataset.over; });
            this.input.addEventListener('change', () => { this.#add(this.input.files); this.input.value = ''; });
            this.startButton.addEventListener('click', () => {
                if (this.parameters.manualUpload && !this.parameters.autoUpload) void this.#startAll();
            });
            this.drop.addEventListener('drop', event => {
                this.drop.removeAttribute('data-over');
                if (!Array.from(event.dataTransfer.types).includes('Files')) return;
                event.preventDefault(); event.stopPropagation();
                this.#add(event.dataTransfer.files);
            });
        }
        setSourceContext(context) { this.#context = context; }
        /** The queue Bag, read at the storepath address at each use; the uploader never keeps it. */
        #storeBag() {
            const store = this.#context.getStaticData(this.#context.attrDatapath('storepath'));
            if (!(store instanceof Bag)) throw new TypeError('uploader storepath must resolve to a Bag');
            return store;
        }
        projectAttributes(attrs, adapt) {
            // A new address is a new queue: the engine of the previous one ends with its selection.
            if (this.#engine && this.#engine.path !== this.#context.attrDatapath('storepath')) {
                this.#clearPreview(); this.#engine.dispose(); this.#engine = null;
                this.#selectedPath = null; this.#requestedPath = null;
                this.#context.writeParameter('selectedPath', null);
            }
            const wasReady = Boolean(this.parameters?.autoUpload && !this.parameters.disabled);
            const rest = super.projectAttributes(attrs, adapt);
            this.input.accept = this.parameters.accept || '';
            this.input.multiple = Boolean(this.parameters.multiple);
            this.input.disabled = Boolean(this.parameters.disabled);
            this.startButton.disabled = Boolean(this.parameters.disabled);
            this.startButton.hidden = Boolean(this.parameters.autoUpload || !this.parameters.manualUpload);
            const {multiple, caption} = this.parameters;
            this.leadText.textContent = caption || (multiple ? uploadText(this.ownerDocument, 'Drag files here or') : uploadText(this.ownerDocument, 'Drag a file here or'));
            this.chooseButton.textContent = multiple ? uploadText(this.ownerDocument, 'choose them from your computer') : uploadText(this.ownerDocument, 'choose it from your computer');
            this.chooseButton.disabled = Boolean(this.parameters.disabled);
            this.drop.setAttribute('aria-disabled', String(Boolean(this.parameters.disabled)));
            const {accept, maxBytes, disabled} = this.parameters;
            if (maxBytes !== null && (!Number.isSafeInteger(maxBytes) || maxBytes < 0))
                throw new TypeError('maxBytes must be a nonnegative safe integer');
            const hints = [];
            if (accept) hints.push(uploadText(this.ownerDocument, 'Accepted: {types}', {types:accept.split(',').map(value => value.trim()).join(', ')}));
            if (maxBytes !== null) hints.push(uploadText(this.ownerDocument, 'Per file: {size}', {size:sizeText(maxBytes, this.#context.locale)}));
            this.hint.textContent = hints.join(' · ');
            this.summary.setAttribute('aria-label', uploadText(this.ownerDocument, 'Upload summary'));
            this.preview.setAttribute('aria-label', uploadText(this.ownerDocument, 'File preview'));
            if (disabled) this.drop.removeAttribute('data-over');
            this.startButton.textContent = uploadText(this.ownerDocument, 'Upload');
            if (this.parameters.selectedPath !== this.#requestedPath) {
                this.#requestedPath = this.parameters.selectedPath;
                this.#selectedPath = this.parameters.selectedPath;
            }
            this.#ensureEngine();
            if (this.#engine) this.#engine.operation = this.parameters.operation;
            this.#render();
            if (!wasReady && this.parameters.autoUpload && !this.parameters.disabled && this.#engine) {
                this.ownerDocument.defaultView.queueMicrotask(() => {
                    if (this.isConnected && this.parameters.autoUpload && !this.parameters.disabled) void this.#startAll();
                });
            }
            return rest;
        }
        #ensureEngine() {
            if (!this.#engine && this.#context && this.parameters) {
                const {gramlot, window} = this.#context.upload();
                this.#engine = new UploadEngine({gramlot, window, data:this.#context.sourceNode.data,
                    path:this.#context.attrDatapath('storepath'), operation:this.parameters.operation,
                    onChange:() => this.#render(), getContext:() => readUploadContext(this.#context.sourceNode,this.parameters.contextPath),
                    onComplete:(item, result) => this.parameters.onComplete ? this.#context.callLogic(this.parameters.onComplete, {item, result}) : null});
            }
        }
        connectedCallback() { this.#ensureEngine(); }
        disconnectedCallback() {
            // DOM relocation into a floating keeps the same Source owner and resources.
            this.ownerDocument.defaultView.queueMicrotask(() => {
                if (this.isConnected) return;
                this.#clearPreview(); this.#engine?.dispose(); this.#engine = null;
            });
        }
        #add(files) {
            if (!this.#engine || this.parameters.disabled) return;
            const selected = [...files];
            this.message.textContent = '';
            if (!this.parameters.multiple && selected.length > 1) { this.message.textContent = uploadText(this.ownerDocument, 'Select one file'); return; }
            const accepted = (this.parameters.accept || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
            for (const file of selected) {
                const filename = file.name.toLowerCase(), type = (file.type || '').toLowerCase();
                if (accepted.length && !accepted.some(rule => rule.startsWith('.') ? filename.endsWith(rule) :
                    rule.endsWith('/*') ? type.startsWith(rule.slice(0, -1)) : type === rule)) {
                    this.message.textContent = uploadText(this.ownerDocument, '{file}: file type is not accepted', {file: file.name}); continue;
                }
                if (this.parameters.maxBytes !== null && file.size > this.parameters.maxBytes) {
                    this.message.textContent = uploadText(this.ownerDocument, '{file}: exceeds the {limit} limit', {file: file.name, limit: sizeText(this.parameters.maxBytes, this.#context.locale)});
                    continue;
                }
                this.#engine.add(file);
            }
            if (this.parameters.autoUpload) void this.#startAll();
        }
        async #startAll() {
            if (!this.#engine || this.parameters.disabled || this.#draining) return;
            this.#draining = true;
            const engine = this.#engine;
            try {
                while (!this.parameters.disabled && this.#engine === engine) {
                    const node = engine.store.getNodes().find(item => item.value.getItem('status') === 'queued');
                    if (!node) break;
                    await engine.start(node.label);
                }
            } finally { this.#draining = false; }
        }
        #select(path) {
            this.#selectedPath = path;
            this.#requestedPath = path;
            this.#context.writeParameter('selectedPath', path);
            this.#render();
        }
        #clearPreview() {
            if (this.#previewUrl) this.ownerDocument.defaultView.URL.revokeObjectURL(this.#previewUrl);
            this.#previewUrl = null; this.#previewId = null;
            this.preview?.replaceChildren();
        }
        async #showPreview(id, file) {
            this.#clearPreview(); this.#previewId = id;
            const type = (file.type || '').toLowerCase();
            if (['image/png','image/jpeg','image/gif','image/webp'].includes(type)) {
                this.#previewUrl = this.ownerDocument.defaultView.URL.createObjectURL(file);
                const image = this.ownerDocument.createElement('img'); image.src = this.#previewUrl;
                image.alt = file.name; image.style.maxWidth = '100%'; image.style.maxHeight = '200px';
                this.preview.append(image); return;
            }
            if ((type.startsWith('text/') || file.name.toLowerCase().endsWith('.grmlt')) && file.size <= 1048576) {
                try {
                    const text = await file.text();
                    if (this.#previewId !== id || !this.isConnected) return;
                    const pre = this.ownerDocument.createElement('pre'); pre.textContent = text;
                    pre.style.maxHeight = '200px'; pre.style.overflow = 'auto'; this.preview.append(pre);
                } catch (error) { if (this.#previewId === id) this.preview.textContent = uploadText(this.ownerDocument, 'Could not preview the file.'); }
                return;
            }
            this.preview.textContent = uploadText(this.ownerDocument, 'No preview available');
        }
        #render() {
            if (!this.list || !this.#context) return;
            const nodes = this.#storeBag().getNodes(), locale = this.#context.locale;
            const doc = this.ownerDocument;
            this.list.replaceChildren();
            const counts = new Map();
            let loaded = 0, size = 0;
            for (const node of nodes) {
                const row = node.value, state = row.getItem('status');
                counts.set(state, (counts.get(state) ?? 0) + 1);
                loaded += row.getItem('loaded'); size += row.getItem('size');
            }
            this.summary.textContent = nodes.length < 2 ? '' : `${uploadText(doc, '{#} file', {count:nodes.length})} — ${sizeText(loaded, locale)} / ${sizeText(size, locale)}` +
                [...counts].map(([state, count]) => ` · ${new Intl.NumberFormat(locale, {useGrouping:'always'}).format(count)} ${uploadStatus(doc, state)}`).join('');
            const action = (caption, handler, disabled = false) => {
                const button = doc.createElement('button'); button.type = 'button'; button.textContent = caption;
                button.disabled = disabled; button.addEventListener('click', handler); return button;
            };
            for (const node of nodes) {
                // The listeners keep the row key only: the row is read at the queue address when they run.
                const row = node.value, label = node.label, state = row.getItem('status'), item = doc.createElement('li');
                item.dataset.state = state;
                if (label === this.#selectedPath) item.dataset.selected = '';
                const file = doc.createElement('div'); file.className = 'file';
                const select = doc.createElement('button');
                select.type = 'button'; select.className = 'name'; select.textContent = row.getItem('name');
                select.disabled = Boolean(this.parameters.disabled);
                select.setAttribute('aria-pressed', String(label === this.#selectedPath));
                select.setAttribute('aria-label', uploadText(this.ownerDocument, 'Select {label}', {label: row.getItem('name')}));
                select.addEventListener('click', () => {
                    this.#select(label);
                    const index = this.#storeBag().getNodes().findIndex(entry => entry.label === label);
                    if (index >= 0) this.list.children[index].querySelector('.name').focus();
                });
                const meta = doc.createElement('span'); meta.className = 'meta';
                meta.textContent = `${sizeText(row.getItem('size'), locale)} · ${uploadStatus(doc, state)}`;
                file.append(select, meta);
                const actions = doc.createElement('div'); actions.className = 'actions';
                if (['preparing','uploading'].includes(state)) {
                    actions.append(action(uploadText(this.ownerDocument, 'Cancel'), () => this.#engine.cancel(label)));
                } else if (['failed','cancelled'].includes(state)) {
                    actions.append(action(uploadText(this.ownerDocument, 'Retry'), () => { this.#engine.retry(label); if (this.parameters.autoUpload) void this.#startAll(); },
                        Boolean(this.parameters.disabled)));
                }
                if (state === 'uncertain') actions.append(action(uploadText(this.ownerDocument, 'Check status'), () => void this.#engine.reconcile(label)));
                if (['queued','completed','failed','cancelled'].includes(state)) {
                    const local = this.#engine?.localFile(label);
                    if (local) actions.append(action(uploadText(this.ownerDocument, 'Preview'), () => void this.#showPreview(label, local)));
                    actions.append(action(uploadText(this.ownerDocument, 'Remove'), () => {
                        if (this.#engine.remove(label)) {
                            if (this.#previewId === label) this.#clearPreview();
                            if (this.#selectedPath === label) this.#select(null);
                        }
                    }, Boolean(this.parameters.disabled)));
                }
                item.append(file, actions);
                const progress = doc.createElement('progress');
                progress.max = row.getItem('size') || 1;
                progress.value = state === 'completed' ? progress.max : row.getItem('loaded');
                progress.setAttribute('aria-label', row.getItem('name'));
                item.append(progress);
                if (row.getItem('error')) {
                    const error = doc.createElement('div'); error.className = 'error'; error.textContent = uploadFailure(doc, state);
                    item.append(error);
                }
                this.list.append(item);
            }
        }
    }
});
