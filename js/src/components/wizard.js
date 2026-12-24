import {fromTytx, toTytx} from '@genrojs/tytx';

// The Stack keeps panel identity and selection. Its nested Forms own all drafts and errors.
export class Wizard {
    completed = new Set();
    busy = false;
    finished = false;

    constructor(stack, context) {
        this.stack = stack;
        this.context = context;
        this.root = context.sourceNode;
        if (this.root.getAttr('form') !== true) throw new TypeError('Wizard requires form=true');
        const make = tag => stack.ownerDocument.createElement(tag);
        this.style = make('style');
        this.style.textContent = `
            .steps,.actions{display:flex;align-items:center;gap:.45em;padding:.6em;flex:none}
            .steps{overflow-x:auto;border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}
            .actions{border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);flex-wrap:wrap}
            .steps button,.actions button{font:inherit;color:inherit;background:none;border:0;
                padding:.45em .7em;border-radius:.4em;cursor:pointer;white-space:nowrap}
            .steps button:disabled,.actions button:disabled{opacity:.55;cursor:default}
            .steps button[aria-current=step],.actions button:last-child{
                background:var(--gramlot-color-primary,Highlight);color:var(--gramlot-color-primary-ink,HighlightText);opacity:1}
            .actions button:first-child{margin-inline-end:auto}
            .actions button:hover:enabled,.steps button:hover:enabled{box-shadow:inset 0 0 0 1px currentColor}
            .steps button[aria-current=step]{font-weight:600}
        `;
        this.steps = make('nav');
        this.steps.className = 'steps';
        this.actions = make('div');
        this.actions.className = 'actions';
        const action = fn => {
            const button = make('button');
            button.type = 'button';
            button.onclick = () => this.run(fn);
            this.actions.append(button);
            return button;
        };
        this.cancel = action(async () => {
            this.root.formState.restore();
            this.completed.clear();
            this.finished = false;
            this.stack.selectPanel(this.records[0]);
            if (stack.parameters.onCancel) await context.callLogic(stack.parameters.onCancel, {});
        });
        this.back = action(() => this.stack.selectPanel(this.records[this.index - 1]));
        this.next = action(() => this.advance());
        stack.control.prepend(this.steps);
        stack.control.append(this.actions);
        stack.shadowRoot.append(this.style);
    }

    dispose() {
        this.disposed = true;
        this.steps.remove();
        this.actions.remove();
        this.style.remove();
    }

    canVisit(record) {
        return !this.busy && !this.finished && this.completed.has(record);
    }

    update(records, target) {
        this.records = records.filter(r => !r.config.hidden && !r.config.disabled);
        this.index = this.records.indexOf(target);
        this.last = this.index === this.records.length - 1;
        const panes = new Map(this.root.value.getNodes().map(node => [node.getAttr('pageName'),node]));
        this.forms = this.records.map(({config}) => {
            const node = panes.get(config.pageName);
            if (!config.pageName || !config.title || node?.nodeTag !== 'contentPane' ||
                !node.getAttr('datapath')?.startsWith('.')) {
                throw new TypeError('Wizard steps require contentPane, pageName, title and relative datapath');
            }
            return node.formState;
        });
        for (const record of this.completed) if (!this.records.includes(record)) this.completed.delete(record);
        this.draw();
    }

    draw() {
        const labels = this.stack.parameters;
        this.cancel.textContent = labels.cancelLabel;
        this.back.textContent = labels.backLabel;
        this.next.textContent = this.last ? labels.finishLabel : labels.nextLabel;
        this.cancel.disabled = this.busy;
        this.back.disabled = this.busy || this.finished || this.index === 0;
        this.next.disabled = this.busy || this.finished;
        this.actions.setAttribute('aria-busy', String(this.busy));
        this.records.forEach((record,i) => {
            let item = this.steps.children[i];
            if (!item) {
                item = this.stack.ownerDocument.createElement('button');
                item.type = 'button';
                this.steps.append(item);
            }
            item.textContent = (this.completed.has(record) ? '✓ ' : (i+1) + '. ') + record.config.title;
            item.disabled = i === this.index || !this.canVisit(record);
            item.onclick = () => this.stack.selectPanel(record);
            if (i === this.index) item.setAttribute('aria-current','step');
            else item.removeAttribute('aria-current');
        });
        while (this.steps.children.length > this.records.length) this.steps.lastChild.remove();
        const active = this.steps.children[this.index];
        if (this.steps.scrollWidth > this.steps.clientWidth) active.scrollIntoView({block:'nearest',inline:'nearest'});
    }

    async run(action) {
        if (this.busy || this.disposed) return;
        this.busy = true;
        this.draw();
        try {
            await action();
        } catch (error) {
            if (!this.disposed) this.context.reportError(error, 'Wizard');
        } finally {
            this.busy = false;
            if (!this.disposed) {
                this.draw();
                this.stack.scheduleSelection();
            }
        }
    }

    async advance() {
        const record = this.records[this.index];
        const form = this.last ? this.root.formState : this.forms[this.index];
        const valid = await form.validate();
        if (this.disposed || this.records[this.index] !== record) return;
        if (!valid) {
            const index = this.forms.findIndex(step => step.errorEntries.length && (this.last || step === form));
            if (index >= 0) {
                this.stack.selectPanel(this.records[index]);
                this.forms[index].focusField(this.forms[index].errorEntries[0].path);
            }
            return;
        }
        if (!this.last) {
            this.completed.add(record);
            this.stack.selectPanel(this.records[this.index + 1]);
            return;
        }
        const data = fromTytx(toTytx(form.data));
        if (await this.context.callLogic(this.stack.parameters.onFinish, {data}) === false || this.disposed) return;
        form.acknowledge(data);
        this.finished = !form.status.dirty;
    }
}
