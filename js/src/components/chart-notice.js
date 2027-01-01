import {chartMessages} from './chart-messages.js';
import {navigationText} from './navigation-messages.js';
import {buttonStyle} from './button-styles.js';
import {ChartSyntaxError} from './chart-syntax.js';
import {chartTypes} from './chart-types/index.js';

import {iconSource} from '../icons.js';

// A CSS mask leaves the chart as the only SVG element in the view.
const ICONS = {error:'warning', info:'info'};

/** Shadow-root styles of the notice; colours follow the `--gramlot-*` theme variables. */
export const CHART_NOTICE_STYLE = `
.chart-notice{display:flex;align-items:flex-start;gap:10px;padding:16px 20px;font:var(--gramlot-sys-typescale-body-medium-size,13px)/1.45 var(--gramlot-font-ui,system-ui,sans-serif);color:var(--gramlot-ink,#243449)}
.chart-notice[hidden]{display:none}
.chart-notice-icon{flex:none;inline-size:20px;block-size:20px;mask:center/contain no-repeat;background:var(--gramlot-action,Highlight)}
.chart-notice[data-kind=error] .chart-notice-icon{background:var(--gramlot-color-error,CanvasText)}
@media(forced-colors:active){.chart-notice .chart-notice-icon{forced-color-adjust:none;background:CanvasText}}
.chart-notice-text{flex:1;min-inline-size:0;white-space:normal;overflow-wrap:anywhere}
${buttonStyle('.chart-notice button,.chart-notice-dialog button')}
.chart-notice-dialog{max-inline-size:min(640px,calc(100vw - 32px));border:var(--gramlot-border-width,1px) solid var(--gramlot-border,#d5dce5);border-radius:var(--gramlot-sys-shape-corner-extra-large,28px);padding:20px 24px;background:var(--gramlot-color-bg-elevated,Canvas);box-shadow:var(--gramlot-sys-elevation-shadow-3,none);color:var(--gramlot-ink,#243449);font:var(--gramlot-sys-typescale-body-medium-size,13px)/1.5 var(--gramlot-font-ui,system-ui,sans-serif)}
.chart-notice-dialog::backdrop{background:color-mix(in srgb,var(--gramlot-color-bg-mask,black) 42%,transparent)}
.chart-notice-dialog h2{margin:0 0 12px;font-size:var(--gramlot-sys-typescale-title-medium-size,16px)}
.chart-notice-dialog h3{margin:14px 0 4px;font-size:var(--gramlot-sys-typescale-title-small-size,14px)}
.chart-notice-dialog p{margin:0 0 6px}
.chart-notice-dialog table{border-collapse:collapse;inline-size:100%}
.chart-notice-dialog th,.chart-notice-dialog td{border-block-end:var(--gramlot-border-width,1px) solid var(--gramlot-border,#d5dce5);padding:4px 6px;text-align:start;vertical-align:top}
.chart-notice-dialog code{font-family:var(--gramlot-sys-typescale-code-font,monospace)}
.chart-notice-dialog form{margin-block-start:16px;text-align:end}`;

function roleParameter(role, roles, tr) {
    if (role.parameter !== 'valueFields' || role.count === 'many') return role.parameter;
    const fixed = roles.filter(item => item.parameter === 'valueFields');
    return fixed.length === 1 ? 'valueFields' : tr('valueFields, position {position}', {position:fixed.indexOf(role) + 1});
}

/** The sections that explain a chart type: what it shows and the columns it reads. */
export function chartTypeSections(type, doc) {
    const tr = chartMessages(doc);
    return [
        {title:tr('What {chart} shows', {chart:tr(type.label).toLowerCase()}), paragraphs:[tr(type.doc)]},
        {title:tr('Columns it reads'), table:[['Column','Parameter','Required','Description'].map(key => tr(key)),
            ...type.syntax.map(role => [tr(role.caption),
                roleParameter(role, type.syntax, tr), tr(role.required ? 'Yes' : 'No'),
                role.count === 'many' ? tr('One or more. {description}', {description:tr(role.doc)}) : tr(role.doc)])]}
    ];
}

/** The sections that explain a chart error; `type` is null when the chart type itself is unknown. */
export function chartErrorSections(error, type, doc) {
    const tr = chartMessages(doc);
    if (error instanceof ChartSyntaxError) {
        const {expected, received, fix} = error.diagnosis;
        return [
            {title:tr('What is wrong'), paragraphs:[error.message]},
            {title:tr('Expected'), paragraphs:[expected]},
            {title:tr('Received'), paragraphs:[received]},
            {title:tr('How to fix it'), paragraphs:[fix]},
            ...chartTypeSections(type, doc)
        ];
    }
    if (!type) return [
        {title:tr('What is wrong'), paragraphs:[error.message]},
        {title:'Supported chart types', paragraphs:[chartTypes.map(item => `${item.id} (${item.label})`).join(', ')]}
    ];
    return [{title:tr('What is wrong'), paragraphs:[error.message]}, ...chartTypeSections(type, doc)];
}

/**
 * The notice shown in place of a chart that is not drawn: an icon, one line and "More info",
 * which opens a dialog with the explanation. `error` uses role alert, `info` role status.
 */
export class ChartNotice {
    #box; #icon; #text; #dialog; #sections = [];
    constructor(doc) {
        this.#box = doc.createElement('div');
        this.#box.className = 'chart-notice'; this.#box.hidden = true;
        this.#icon = doc.createElement('span');
        this.#icon.className = 'chart-notice-icon'; this.#icon.setAttribute('aria-hidden', 'true');
        this.#text = doc.createElement('div'); this.#text.className = 'chart-notice-text'; this.#text.hidden = true;
        this.#text.setAttribute('role', 'alert');
        const more = doc.createElement('button');
        more.type = 'button'; more.textContent = navigationText(doc, 'More info');
        more.addEventListener('click', () => this.open());
        this.#dialog = doc.createElement('dialog');
        this.#dialog.className = 'chart-notice-dialog';
        this.#box.append(this.#icon, this.#text, more, this.#dialog);
    }
    get element() { return this.#box; }
    get hidden() { return this.#box.hidden; }
    get dialog() { return this.#dialog; }
    get text() { return this.#text; }

    error(message, title, sections) { this.#show('error', 'alert', message, title, sections); }
    info(message, title, sections) { this.#show('info', 'status', message, title, sections); }
    hide() {
        this.#box.hidden = this.#text.hidden = true; this.#text.textContent = '';
        if (this.#dialog.open) this.#dialog.close();
    }

    /** Fill and open the dialog with the explanation of the current notice. */
    open() {
        const doc = this.#dialog.ownerDocument;
        const heading = doc.createElement('h2'); heading.textContent = this.#sections.title;
        const parts = [heading];
        for (const section of this.#sections.items) {
            const title = doc.createElement('h3'); title.textContent = section.title; parts.push(title);
            for (const text of section.paragraphs ?? []) { const p = doc.createElement('p'); p.textContent = text; parts.push(p); }
            if (section.table) {
                const table = doc.createElement('table');
                section.table.forEach((cells, index) => {
                    const row = table.insertRow();
                    for (const value of cells) {
                        const cell = doc.createElement(index ? 'td' : 'th'); cell.textContent = value; row.append(cell);
                    }
                });
                parts.push(table);
            }
        }
        const form = doc.createElement('form'); form.method = 'dialog';
        const close = doc.createElement('button'); close.textContent = navigationText(doc, 'Close'); form.append(close);
        parts.push(form);
        this.#dialog.replaceChildren(...parts);
        this.#dialog.showModal();
    }

    #show(kind, role, message, title, sections) {
        this.#box.dataset.kind = kind;
        this.#text.setAttribute('role', role);
        this.#icon.style.maskImage = 'url(' + JSON.stringify(iconSource(this.#icon, ICONS[kind])) + ')';
        this.#text.textContent = message;
        this.#sections = {title, items:sections};
        this.#box.hidden = this.#text.hidden = false;
    }
}
