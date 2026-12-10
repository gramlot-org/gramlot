/** A presentation of resident row keys. Missing ancestors never enter the source Bag. */
export class GridHierarchy {
    #open = new Set();
    entries = new Map();

    toggle(path) {
        if (this.#open.has(path)) this.#open.delete(path);
        else this.#open.add(path);
    }

    /** Project `rows` as the tree on screen: the rows of open branches, virtual branch rows included. */
    project(rows, column, read) {
        this.entries = this.#entries(rows, column, read, path => this.#open.has(path));
        return [...this.entries.keys()];
    }

    /** The keys of the records of `rows` in tree order; with `closedBranches`, also the records inside closed branches. */
    records(rows, column, read, closedBranches) {
        const entries = this.#entries(rows, column, read, closedBranches ? () => true : path => this.#open.has(path));
        return [...entries].filter(([, entry]) => !entry.virtual).map(([label]) => label);
    }

    #entries(rows, column, read, isOpen) {
        const roots = new Map();
        const occupied = new Set(rows.map(row => row.label));
        for (const row of rows) {
            const value = read(row, column.field);
            if (typeof value !== 'string') throw new TypeError('grid hierarchical paths must be text');
            let children = roots, parent = null;
            for (const caption of value.split(column.hierarchical)) {
                let item = children.get(caption);
                if (!item) {
                    const path = parent ? parent.path + column.hierarchical + caption : caption;
                    item = {path, caption, depth:parent ? parent.depth + 1 : 0, children:new Map(), labels:[]};
                    children.set(caption, item);
                }
                parent = item;
                children = item.children;
            }
            parent.labels.push(row.label);
        }
        const entries = new Map();
        const visit = item => {
            const branch = item.children.size > 0;
            const opened = branch && isOpen(item.path);
            const virtual = !item.labels.length;
            if (virtual) {
                let key = '@group:' + item.path;
                while (occupied.has(key)) key = '@' + key;
                occupied.add(key);
                item.labels.push(key);
            }
            item.labels.forEach((label, index) => entries.set(label, {
                path:item.path, caption:item.caption, depth:item.depth, virtual, branch:branch && index === 0, opened
            }));
            if (opened) item.children.forEach(visit);
        };
        roots.forEach(visit);
        return entries;
    }
}
