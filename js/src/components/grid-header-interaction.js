/** Shared column resize gestures; Data owns field widths, per-grid layout owns the row header. */
export class GridHeaderInteraction {
    #head;
    #control;
    #structure;
    #sort;
    #rowLayout;
    #layoutChanged;
    #previewWidth;
    #quickEdit;
    #hold;
    #suppressClick = false;
    #gesture = null;
    #drag = null;
    columnMenu = null;
    constructor(head, control, structure, sort, rowLayout, layoutChanged, previewWidth, quickEdit) {
        this.#quickEdit = quickEdit;
        this.#previewWidth = previewWidth;
        this.#head = head;
        this.#control = control;
        this.#structure = structure;
        this.#sort = sort;
        this.#rowLayout = rowLayout;
        this.#layoutChanged = layoutChanged;
    }
    connect() {
        this.#head.addEventListener('click', this.#click);
        this.#head.addEventListener('pointerdown', this.#start);
        this.#head.addEventListener('pointermove', this.#move);
        this.#head.addEventListener('pointerup', this.#finish);
        this.#head.addEventListener('pointerleave', this.#releaseHold);
        this.#head.addEventListener('pointercancel', this.#cancel);
        this.#head.addEventListener('lostpointercapture', this.#cancel);
        this.#head.addEventListener('keydown', this.#key);
        this.#head.addEventListener('dragstart', this.#dragStart);
        this.#head.addEventListener('dragover', this.#dragOver);
        this.#head.addEventListener('drop', this.#drop);
    }
    disconnect() {
        this.cancel();
        this.#head.removeEventListener('click', this.#click);
        this.#head.removeEventListener('pointerdown', this.#start);
        this.#head.removeEventListener('pointermove', this.#move);
        this.#head.removeEventListener('pointerup', this.#finish);
        this.#head.removeEventListener('pointerleave', this.#releaseHold);
        this.#head.removeEventListener('pointercancel', this.#cancel);
        this.#head.removeEventListener('lostpointercapture', this.#cancel);
        this.#head.removeEventListener('keydown', this.#key);
        this.#head.removeEventListener('dragstart', this.#dragStart);
        this.#head.removeEventListener('dragover', this.#dragOver);
        this.#head.removeEventListener('drop', this.#drop);
    }
    #click = event => {
        if (this.#suppressClick) { this.#suppressClick = false; return; }
        if (event.target.closest('.column-resize, .column-filter, .grid-set-check-all')) return;
        const header = event.target.closest('th[data-field]');
        if (header) this.#sort(header.dataset.field, event.shiftKey);
    };
    #dragStart = event => {
        this.#releaseHold();
        if (event.target.closest('.column-filter, .grid-set-check-all')) { event.preventDefault(); return; }
        const header = event.target.closest('th[data-field]');
        if (!header || this.#gesture) { event.preventDefault(); return; }
        this.#suppressClick = true;
        this.#begin(event, header.dataset.field, false, header.textContent);
        header.classList.add('column-dragging');
    };
    restoreDrag(event, field, caption) {
        event.stopPropagation();
        this.#begin(event, field, true, caption);
    }
    #begin(event, field, restore, caption) {
        this.#drag?.controller.abort();
        const doc = this.#head.ownerDocument;
        const controller = new doc.defaultView.AbortController();
        const {signal} = controller;
        this.#drag = {field, restore, controller};
        doc.addEventListener('dragend', this.#clearDrag, {signal, capture:true});
        if (!restore && this.columnMenu) {
            doc.addEventListener('dragover', this.#outside, {signal});
            doc.addEventListener('drop', this.#outside, {signal});
        }
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', caption);
    }
    #outside = event => {
        if (!this.columnMenu.outside(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        if (event.type !== 'drop') return;
        const {field} = this.#drag;
        const structure = this.#structure();
        this.#clearDrag();
        // Keep the source mounted until the native dragend reaches the renderer.
        this.#head.ownerDocument.defaultView.setTimeout(() => {
            if (this.#head.isConnected && this.#structure() === structure)
                this.columnMenu.setHidden(field, true);
        }, 0);
    };
    #dropTarget(event) {
        const header = event.target.closest('th[data-field]');
        if (!this.#drag || !header) return null;
        // Columns are matched by field: a field that left the structure during the drag has no drop.
        if (header.dataset.field === this.#drag.field || !this.#structure().fields.includes(this.#drag.field)) return null;
        return {header, field:header.dataset.field,
            after:event.clientX > header.getBoundingClientRect().left + header.getBoundingClientRect().width / 2};
    }
    #dragOver = event => {
        const target = this.#dropTarget(event);
        for (const cell of this.#head.querySelectorAll('[data-drop]')) cell.removeAttribute('data-drop');
        if (!target) return;
        // A valid internal move belongs to this Grid even inside a drop target.
        event.stopPropagation();
        event.preventDefault(); event.dataTransfer.dropEffect = 'move';
        target.header.dataset.drop = target.after ? 'after' : 'before';
    };
    #drop = event => {
        const target = this.#dropTarget(event);
        if (!target) return;
        event.stopPropagation();
        event.preventDefault();
        const {field, restore} = this.#drag;
        this.#clearDrag();
        this.#structure().moveColumn(field, target.field, target.after);
        if (restore) this.columnMenu.setHidden(field, false);
        this.#head.querySelector(`th[data-field="${field}"]`)?.focus({preventScroll:true});
    };
    #clearDrag = () => {
        this.#drag?.controller.abort();
        this.#drag = null;
        for (const cell of this.#head.querySelectorAll('th')) {
            cell.classList.remove('column-dragging'); cell.removeAttribute('data-drop');
        }
    };
    #target(header) {
        const field = header.dataset.field;
        if (field === undefined) {
            const layout = this.#rowLayout();
            return {identity:layout, width:layout.headerWidth, setWidth:width => {
                layout.setHeaderWidth(width); this.#layoutChanged();
            }};
        }
        const structure = this.#structure();
        return {identity:field, width:structure.columnWidth(field), setWidth:width => structure.setColumnWidth(field, width)};
    }
    #minimum(header) {
        if (header.classList.contains('row-heading')) {
            return Math.max(40, Math.ceil(header.querySelector('.row-number-measure').getBoundingClientRect().width));
        }
        return Number.parseFloat(this.#control.ownerDocument.defaultView.getComputedStyle(this.#control)
            .getPropertyValue('--gramlot-grid-column-min-width')) || 40;
    }
    #start = event => {
        this.#suppressClick = false;
        this.#releaseHold();
        const headerCell=event.target.closest('th[data-field],th[data-columnset]');
        if (event.button===0 && event.shiftKey && headerCell && !event.target.closest('.column-resize,.column-filter,.grid-set-check-all')) {
            const timer=setTimeout(()=>{
                this.#releaseHold();
                this.#suppressClick=this.#quickEdit(headerCell.dataset.field,headerCell.dataset.columnset);
            },550);
            this.#hold={timer,x:event.clientX,y:event.clientY};
        }
        const handle = event.target.closest('.column-resize');
        if (!handle || event.button !== 0 || this.#gesture) return;
        const header = handle.closest('th');
        const field = header.dataset.field;
        const target = this.#target(header);
        const tables = [...this.#control.querySelectorAll('table')];
        const headers = [...this.#head.querySelectorAll('th[scope=col]')];
        const widths = headers.map(cell => cell.getBoundingClientRect().width);
        this.#gesture = {pointerId:event.pointerId, field, header, identity:target.identity, originalWidth:target.width,
            x:event.clientX, index:headers.indexOf(header), widths, width:header.getBoundingClientRect().width,
            tables:tables.map(table => ({table, width:table.style.width,
                columns:[...table.querySelectorAll('col')].map(col => ({col, width:col.style.width}))}))};
        this.#head.setPointerCapture(event.pointerId);
        this.#control.classList.add('resizing');
        event.preventDefault();
    };
    #releaseHold = () => {
        if (this.#hold) clearTimeout(this.#hold.timer);
        this.#hold=null;
    };
    #move = event => {
        if (this.#hold && Math.hypot(event.clientX-this.#hold.x,event.clientY-this.#hold.y)>5) this.#releaseHold();
        const gesture = this.#gesture;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        gesture.width = Math.max(this.#minimum(gesture.header), Math.round(gesture.widths[gesture.index] + event.clientX - gesture.x));
        if (gesture.field !== undefined) this.#previewWidth(gesture.field, gesture.width + 'px');
        const widths = gesture.widths.map((width, index) => index === gesture.index ? gesture.width : width);
        for (const {table, columns} of gesture.tables) {
            table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`;
            columns.forEach(({col}, index) => { col.style.width = `${widths[index]}px`; });
        }
    };
    #finish = event => {
        this.#releaseHold();
        const gesture = this.#gesture;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        this.#move(event);
        const current = this.#target(gesture.header);
        this.#suppressClick = true;
        this.cancel();
        // A concurrent width edit, also by a replaced struct, wins over this gesture.
        if (current.identity !== gesture.identity || current.width !== gesture.originalWidth) return;
        current.setWidth(gesture.width);
        this.#focus(gesture.field);
    };
    #key = event => {
        if (event.target.closest('.column-filter, .grid-set-check-all')) return;
        if (event.key === 'Escape' && this.#gesture) {
            this.cancel(); event.preventDefault(); return;
        }
        const handle = event.target.closest('.column-resize');
        if (!handle && ['Enter', ' '].includes(event.key)) {
            const header = event.target.closest('th[data-field]');
            if (header) { event.preventDefault(); this.#sort(header.dataset.field, event.shiftKey); }
            return;
        }
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        if (!handle) {
            const header = event.target.closest('th[data-field]');
            if (!header || !event.altKey) return;
            const field = header.dataset.field, structure = this.#structure();
            const target = structure.adjacentField(field, event.key === 'ArrowRight' ? 1 : -1);
            if (target !== null) {
                structure.moveColumn(field, target, event.key === 'ArrowRight');
                this.#head.querySelector(`th[data-field="${field}"]`).focus({preventScroll:true});
            }
            event.preventDefault(); return;
        }
        const header = handle.closest('th');
        const delta = (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 1 : 10);
        this.#target(header).setWidth(Math.max(this.#minimum(header), Math.round(header.getBoundingClientRect().width + delta)));
        this.#focus(header.dataset.field);
        event.preventDefault();
    };
    #focus(field) {
        this.#head.querySelector(field === undefined ? '.row-heading .column-resize' : `th[data-field="${field}"] .column-resize`).focus({preventScroll:true});
    }
    #cancel = () => { this.#releaseHold(); if (this.#gesture) this.cancel(); };
    cancel() {
        this.#releaseHold();
        this.#clearDrag();
        const gesture = this.#gesture;
        if (!gesture) return;
        this.#gesture = null;
        if (gesture.field !== undefined) this.#previewWidth(gesture.field, null);
        for (const {table, width, columns} of gesture.tables) {
            table.style.width = width;
            for (const {col, width} of columns) col.style.width = width;
        }
        this.#control.classList.remove('resizing');
        if (this.#head.hasPointerCapture(gesture.pointerId)) this.#head.releasePointerCapture(gesture.pointerId);
    }
}
