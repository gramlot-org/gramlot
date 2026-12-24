/** A presentation of resident row keys. Missing ancestors never enter the source Bag. */
export class GridHierarchy {
    #open = new Set();
    #search = null;
    #collapsedSearchPaths = new Set();
    entries = new Map();

    toggle(path) {
        const paths = this.#search ? this.#collapsedSearchPaths : this.#open;
        if (paths.has(path)) paths.delete(path);
        else paths.add(path);
    }

    project(rows, column, read, metadata, search) {
        if (search !== this.#search) {
            this.#search = search;
            this.#collapsedSearchPaths.clear();
        }
        this.entries = this.#entries(rows, column, read, metadata, path => this.#isOpen(path));
        return [...this.entries.keys()];
    }

    #isOpen(path) {
        return this.#search ? !this.#collapsedSearchPaths.has(path) : this.#open.has(path);
    }

    records(rows, column, read, closedBranches) {
        const entries = this.#entries(rows, column, read, null, path => closedBranches || this.#isOpen(path));
        return [...entries].filter(([, entry]) => !entry.virtual).map(([label]) => label);
    }

    #entries(rows, column, read, metadata, isOpen) {
        // Metadata labels are literal identifiers, including dots in a path or a selector.
        const presentation = new Map(metadata?.getNodes().map(node => [node.label, node.staticValue]));
        const roots = new Map();
        const occupied = new Set(rows.map(row => row.label));
        for (const row of rows) {
            const value = read(row, column.field);
            if (typeof value !== 'string') throw new TypeError('grid hierarchical paths must be text');
            let children = roots, parent = null;
            // Rows are already sorted by the supplied path. Only the identifier enters the tree.
            for (const segment of value.split(column.hierarchical)) {
                const caption = segment.replace(/^\[\[\d+\]\]/, '');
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
            const branch = item.children.size > 0 || presentation.get(item.path)?.getItem('hasChildren') === true;
            const opened = branch && isOpen(item.path);
            const virtual = !item.labels.length;
            if (virtual) {
                let key = '@group:' + item.path;
                while (occupied.has(key)) key = '@' + key;
                occupied.add(key);
                item.labels.push(key);
            }
            const meta = presentation.get(item.path);
            item.labels.forEach((label, index) => entries.set(label, {
                path:item.path, caption:meta?.getItem('caption') ?? item.caption,
                icon:meta?.getItem('icon'), color:meta?.getItem('color'), fontWeight:meta?.getItem('fontWeight'), background:meta?.getItem('background'),
                depth:item.depth, virtual, branch:branch && index === 0, opened
            }));
            if (opened) item.children.forEach(visit);
        };
        roots.forEach(visit);
        return entries;
    }
}
