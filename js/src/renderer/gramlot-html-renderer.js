/* @ts-self-types="./gramlot-html-renderer.d.ts" */
/**
 * The string renderer of a Gramlot Source.
 *
 * @module
 */
import {HtmlBuilder, HtmlRenderer, SourceBag, SvgBuilder, sourceAttributeItems} from '@genrojs/builders';
import {GramlotSvgRenderer} from './gramlot-svg-renderer.js';
import {webcomponentCode} from '../webcomponent.js';
import {FormattedContent} from '../boolean-format.js';
import {formatValue} from '../format.js';
import {
    SVG_NS, XHTML_NS, boundaryAttributes, displayItem, domNames, isExpression,
    requireNoScriptAttributes, requireStyleClassAttributes, splitNativeAttributes, textValue, withCssVariables, withDataSrcdocSandbox, withFrameQuery, withoutBindingAttributes,
    withoutNullValues,
} from './attributes.js';

/**
 * The string renderer of a Gramlot Source, the same class as the Python GramlotHtmlRenderer.
 * It carries the Gramlot attribute rules on Builder's HtmlRenderer: style shortcuts, the parent-dialect
 * prefix, noConvertStyle, DOM names, `format` and `mask`, `_text` as node text and the document wrapper.
 * The live GramlotRenderer extends it and replaces only the output.
 */
export class GramlotHtmlRenderer extends HtmlRenderer {
    // noConvertStyle attributes taken out in _handleMeta, put back after adaptAttrs.
    #nativeAttributes = new WeakMap();
    // The `==` node value computed by evaluateExpressions, read when the node text is written.
    #expressionValues = new WeakMap();

    /**
     * The node text of `value` through `formatValue`, as Gramlot.format without a page context.
     * The node gives the locale and, for DHZ, the time zone. A string renderer writes text only.
     */
    format(value, options) {
        const result = formatValue(value, options);
        if (result instanceof FormattedContent) {
            throw new RangeError('A string renderer writes text: elements, markup and colour swatches of a format need the browser');
        }
        return result;
    }

    /** The compiler of the `==` expressions: a string renderer has none and writes no `==` (S09). */
    get inlineCompiler() { return null; }

    /** HTML nodes (GramlotBuilder, HtmlBuilder) → this renderer; SVG nodes → one GramlotSvgRenderer owned by it. */
    getRender(builder) {
        if (!this.renders.has(builder)) {
            if (builder instanceof HtmlBuilder) this.addRender(builder, this);
            else if (builder instanceof SvgBuilder) this.addRender(builder, new GramlotSvgRenderer(builder, this));
        }
        return super.getRender(builder);
    }

    /**
     * Builder's walk of one node (RendererBase.render), with its values resolved by the root builder of the
     * Source: the page's GramlotBuilder, whose `evaluatePointerExpression` compiles the `:=` expressions.
     * The library builder of a sub-builder node (SVG, HTML inside SVG) shares the Data but has no page
     * hook: its `runtimeValues` computes no expression. The node's own builder still validates its
     * dialect values and its own renderer writes its attributes. A data-element renders nothing: recognized
     * before runtimeValues (R08, revision 10); Gramlot grammars declare no Builder `@component`.
     * A Source node given as an attribute value becomes its reference first (#241).
     */
    render(node, opts = {}) {
        node.referenceAttributes();
        if (node._getMeta('data_element')) return null;
        const [item, runtimeAttrs] = node.rootBuilder.runtimeValues(node);
        const renderer = this.getRender(node.builder);
        let [tag, attrs] = renderer._handleMeta(node, runtimeAttrs);
        if (!node._getMeta('subbuilder')) attrs = renderer.adaptAttrs(attrs);
        return renderer.renderedItem(node, node.value instanceof SourceBag ? this.renderChildren(node.value, opts) : item, attrs, {tag, ...opts});
    }

    /**
     * Builder's meta; then the noConvertStyle attributes of the tag are set aside, because adaptAttrs
     * has no tag. A sub-builder boundary node keeps its attributes literal, with the Gramlot filters and
     * names; the `html` boundary inside SVG is a `foreignObject` in the SVG namespace. No attribute
     * makes the browser run a text: no `on<event>`, no `javascript:` URL, no `srcdoc` from Data without `sandbox`.
     */
    _handleMeta(node, runtimeAttrs) {
        const prefixes = this.builder.constructor.dialectPrefixes;
        let evaluated = this.evaluateExpressions(node, runtimeAttrs);
        if (node.nodeTag === 'iframe') evaluated = withFrameQuery(evaluated);
        requireNoScriptAttributes(node, evaluated, prefixes);
        let [tag, attrs] = super._handleMeta(node, withDataSrcdocSandbox(node, evaluated, prefixes));
        requireStyleClassAttributes(node, attrs, prefixes);
        if (node.nodeTag === 'webcomponent') {
            tag = webcomponentCode(node.getAttr());
            const {code, ...rest} = attrs;
            attrs = rest;
        }
        if (node._getMeta('subbuilder')) {
            const boundary = boundaryAttributes(attrs);
            if (node._getMeta('subbuilder') === 'html') boundary.xmlns = SVG_NS;
            return [tag, boundary];
        }
        const [rest, native] = splitNativeAttributes(tag, attrs);
        // Choice predicates and their arguments are component inputs, never CSS filters.
        if (node._getMeta('gramlot_component')?.parameters.filter?.dtype === 'T') {
            for (const key of Object.keys(rest)) {
                if (key === 'filter' || key.startsWith('filter_')) delete rest[key];
            }
        }
        if (Object.keys(native).length) this.#nativeAttributes.set(node, native);
        return [tag, rest];
    }

    /**
     * Step 3 of Q11.2 on the attributes of `node` resolved by runtimeValues, for HTML and SVG nodes: every
     * `==` attribute, and a `==` node value, evaluated by the page's InlineCompiler (§4.10); without a
     * compiler they are null and nothing is written.
     */
    evaluateExpressions(node, runtimeAttrs) {
        const compiler = this.inlineCompiler;
        const evaluate = (attr, expr) => (compiler ? compiler.compileExpression(node, attr, expr)(runtimeAttrs) : null);
        const attrs = {...runtimeAttrs};
        for (const [name, raw] of sourceAttributeItems(node.getAttr())) {
            if (node.nodeTag === 'menuline' && ['caption','icon','tooltip','command'].includes(name)) continue;
            if (isExpression(raw) && Object.hasOwn(attrs, name)) attrs[name] = evaluate(name, raw);
        }
        if (isExpression(node.value)) this.#expressionValues.set(node, evaluate('', node.value));
        return attrs;
    }

    /** The node text of `node`: its `==` value computed by evaluateExpressions, otherwise `item`. */
    expressionValue(node, item) {
        return isExpression(node.value) ? this.#expressionValues.get(node) ?? null : item;
    }

    /** `attrs` with the noConvertStyle attributes set aside by _handleMeta for `node`, null values excluded. */
    restoreNativeAttributes(node, attrs) {
        const native = this.#nativeAttributes.get(node);
        if (!native) return attrs;
        this.#nativeAttributes.delete(node);
        return {...attrs, ...withoutNullValues(native)};
    }

    /**
     * `_meta`, binding attributes and null values out; `html_<name>` is the literal attribute `<name>`
     * and `gramlot_<name>` an error; `dtype` kept for the display directives; Builder's style shortcuts on the rest,
     * a `--name` value as `var(--name)`; DOM names.
     */
    adaptAttrs(attrs) {
        const {_meta, ...rest} = attrs;
        const own = `${this.builder.constructor._name}_`;
        const prefixes = this.builder.constructor.dialectPrefixes;
        const literal = {};
        const styled = {};
        for (const [name, value] of Object.entries(withoutBindingAttributes(rest))) {
            if (value == null) continue;
            if (name.startsWith(own)) {
                throw new Error(`${name}: the attribute prefix '${own}' is not accepted; use the prefix '${prefixes[0]}'`);
            }
            // Builder retains dtype (retainedAttrPrefixes); the Gramlot display directives consume it.
            if (name === 'dtype') {
                literal.dtype = value;
                continue;
            }
            const prefix = prefixes.find(candidate => name.startsWith(candidate));
            if (prefix) literal[name.slice(prefix.length)] = value;
            else styled[name] = value;
        }
        return domNames({...super.adaptAttrs(withCssVariables(styled, name => this._isStyleContribution(name))), ...literal});
    }

    /** The HTML string of one node: noConvertStyle put back, display directives consumed, `_text` as node text. */
    renderedItem(node, item, runtimeAttrs, opts = {}) {
        let attrs;
        [item, attrs] = displayItem(this.expressionValue(node, item), this.restoreNativeAttributes(node, runtimeAttrs),
            (value, options) => this.format(value, options));
        const {_text, ...rest} = attrs;
        if (Array.isArray(item) && _text != null) item = [this._escapeText(textValue(_text)), ...item];
        const shown = node.parentNode?._getMeta('subbuilder') === 'html' ? {xmlns: XHTML_NS, ...rest} : rest;
        return super.renderedItem(node, item, shown, opts);
    }

    /** Builder's finalize; `doctype` prepends `<!doctype html>` and wraps the output in `<html>` when the root is not `html`. */
    finalize(result, target = null, opts = {}) {
        if (!opts.doctype) return super.finalize(result, target, opts);
        let text = this._composeStringFragments(result);
        const roots = this.builder.source.getNodes().filter(node => !node._getMeta('data_element'));
        if (!(roots.length === 1 && roots[0].nodeTag === 'html')) text = `<html>${text}</html>`;
        return super.finalize(`<!doctype html>${text}`, target, opts);
    }
}
