/**
 * Compose the toolbar of an editor frame in `bar`, a `menu(presentation="bar")` Source node.
 *
 * `editor` describes one editor: `namespace`, `commands`, `groups` (name to command names),
 * `submenus` (command name to `[parameter, choices]`) and `choices` (name to `{key: [caption, icon]}`).
 * `entries` is the ordered toolbar: a group name, a command name or `-`. A group is a segment of its own;
 * consecutive command names form one segment; `-` ends a segment. One divider separates two segments.
 * A submenu command shows one line for each choice.
 */
export function editorToolbar(bar, editor, entries) {
    const {namespace, commands, groups, submenus, choices} = editor;
    const segments = [[]];
    for (const entry of entries) {
        if (entry === '-') segments.push([]);
        else if (Object.hasOwn(groups, entry)) segments.push([...groups[entry]], []);
        else if (Object.hasOwn(commands, entry)) segments.at(-1).push(entry);
        else throw new TypeError(`${namespace} toolbar: unknown entry '${entry}'`);
    }
    const filled = segments.filter(segment => segment.length);
    if (!filled.length) throw new TypeError(`${namespace} toolbar: no command`);
    const names = filled.flat();
    const repeated = names.find((name, index) => names.indexOf(name) !== index);
    if (repeated !== undefined) throw new TypeError(`${namespace} toolbar: '${repeated}' is given twice`);
    filled.forEach((segment, index) => {
        if (index) bar.menuline('-', {node_label:`divider_${index}`});
        for (const name of segment) {
            if (!Object.hasOwn(submenus, name)) { bar.menuline({command:`${namespace}:${name}`, node_label:name}); continue; }
            const [parameter, list] = submenus[name], definition = commands[name];
            const menu = bar.menuline({caption:definition.label, icon:definition.icon, node_label:name}).menu();
            for (const [key, [caption, icon]] of Object.entries(choices[list])) {
                menu.menuline({command:`${namespace}:${name}`, caption, parameters:{[parameter]:key}, node_label:key,
                    ...(icon === null ? {} : {icon})});
            }
        }
    });
}
