// Highlight authored component names against the collections of this editor's page.
import {Prec} from '@codemirror/state';
import {syntaxTree} from '@codemirror/language';
import {Decoration, EditorView, ViewPlugin} from '@codemirror/view';

const component = Decoration.mark({class: 'cm-gramlot-component'});
const attribute = Decoration.mark({class: 'cm-gramlot-attribute'});

function highlight(view, builder, mode) {
    const marks = [];
    const text = node => view.state.sliceDoc(node.from, node.to);
    function markComponent(name) {
        const tag = builder.schemaTagNames[text(name).toLowerCase()];
        const definition = builder.schema[tag]?._meta?.gramlot_component;
        if (definition) marks.push(component.range(name.from, name.to));
        return definition;
    }
    function markAttribute(name, definition) {
        if (definition && Object.hasOwn(definition.parameters, text(name))) {
            marks.push(attribute.range(name.from, name.to));
        }
    }
    function call(expression) {
        const member = expression.firstChild;
        if (member?.name !== 'MemberExpression' || member.lastChild?.name !== 'PropertyName') return;
        const args = expression.getChild('ArgList');
        if (!args) return;
        const definition = markComponent(member.lastChild);
        if (!definition) return;
        if (mode === 'gramlot-py') {
            for (const key of args.getChildren('VariableName')) {
                if (key.nextSibling?.name === 'AssignOp') markAttribute(key, definition);
            }
        } else {
            for (const object of args.getChildren('ObjectExpression')) {
                for (const prop of object.getChildren('Property')) {
                    const key = prop.getChild('PropertyDefinition');
                    if (key) markAttribute(key, definition);
                }
            }
        }
    }
    function nextToken(node) {
        let next = node.nextSibling;
        while (next && ['LineComment', 'BlockComment'].includes(next.name)) next = next.nextSibling;
        return next;
    }
    function rustCall(expression) {
        const field = expression.firstChild;
        if (field?.name !== 'FieldExpression' || field.lastChild?.name !== 'FieldIdentifier') return;
        const definition = markComponent(field.lastChild);
        const kwargs = expression.getChild('ArgList')?.getChild('MacroInvocation');
        if (!definition || !kwargs || text(kwargs.firstChild) !== 'kw') return;
        const body = kwargs.getChild('BracedTokens');
        if (!body) return;
        let keyPosition = true;
        for (let key = nextToken(body.firstChild); key; key = nextToken(key)) {
            if (keyPosition && key.name === 'Identifier' && nextToken(key)?.name === ':') {
                markAttribute(key, definition);
            }
            keyPosition = key.name === ',';
        }
    }
    const tree = syntaxTree(view.state);
    tree.iterate({from:view.viewport.from, to:view.viewport.to, enter(ref) {
        if (ref.name !== 'CallExpression') return;
        if (mode === 'gramlot-rs') rustCall(ref.node);
        else call(ref.node);
    }});
    return Decoration.set(marks, true);
}

export function gramlotHighlighting(builder, mode) {
    return [EditorView.baseTheme({
        '.cm-gramlot-component': {fontWeight:'bold', color:'var(--gramlot-editor-function, CanvasText)'},
        '.cm-gramlot-attribute': {color:'var(--gramlot-editor-number, CanvasText)'}
    }), Prec.highest(ViewPlugin.fromClass(class {
        constructor(view) { this.decorations = highlight(view, builder, mode); }
        update(update) {
            if (update.docChanged || update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
                this.decorations = highlight(update.view, builder, mode);
            }
        }
    }, {decorations: plugin => plugin.decorations}))];
}
