/* @ts-self-types="./gramlot-svg-renderer.d.ts" */
/**
 * The renderer of the SVG nodes of a Gramlot Source.
 *
 * @module
 */
import {SvgRenderer} from '@genrojs/builders';
import {
    boundaryAttributes, domNames, requireNoScriptAttributes, requireStyleClassAttributes, textValue, withoutBindingAttributes, withoutNullValues,
} from './attributes.js';

// SVG presentation attributes written with `-`: a copy of KEBAB_ATTRS in genro-builders-js
// src/renderer/svg.js, which converts them only when it writes the SVG text. The live DOM needs them too.
const KEBAB_ATTRS = new Set([
    'alignment_baseline', 'baseline_shift', 'clip_path', 'clip_rule',
    'color_interpolation', 'color_interpolation_filters', 'dominant_baseline',
    'fill_opacity', 'fill_rule', 'flood_color', 'flood_opacity',
    'font_family', 'font_size', 'font_size_adjust', 'font_stretch',
    'font_style', 'font_variant', 'font_weight', 'glyph_orientation_horizontal',
    'glyph_orientation_vertical', 'image_rendering', 'letter_spacing',
    'lighting_color', 'marker_end', 'marker_mid', 'marker_start',
    'overline_position', 'overline_thickness', 'paint_order',
    'pointer_events', 'shape_rendering', 'stop_color', 'stop_opacity',
    'strikethrough_position', 'strikethrough_thickness', 'stroke_dasharray',
    'stroke_dashoffset', 'stroke_linecap', 'stroke_linejoin',
    'stroke_miterlimit', 'stroke_opacity', 'stroke_width',
    'text_anchor', 'text_decoration', 'text_rendering',
    'underline_position', 'underline_thickness', 'unicode_bidi',
    'word_spacing', 'writing_mode',
]);

/** SVG attribute names: the KEBAB_ATTRS names with `-` (translation of SvgRenderer._formatAttrs of Builder). */
function svgNames(attrs) {
    return Object.fromEntries(Object.entries(attrs).map(([name, value]) => [
        KEBAB_ATTRS.has(name) ? name.replaceAll('_', '-') : name, value,
    ]));
}

/**
 * The renderer of the SVG nodes of a Gramlot Source, owned by a GramlotHtmlRenderer.
 * Attributes: SVG kebab names, no style shortcuts, Gramlot names. Output: a string
 * under a string owner, the owner's DOM under the live GramlotRenderer.
 */
export class GramlotSvgRenderer extends SvgRenderer {
    constructor(builder, owner) {
        super(builder);
        this._owner = owner;
    }

    get owner() { return this._owner; }

    /**
     * Builder's meta on the attributes with the `==` evaluated by the owner, with no `on<event>` and no
     * `javascript:` URL; a sub-builder boundary node keeps its attributes literal, with the Gramlot filters and names.
     */
    _handleMeta(node, runtimeAttrs) {
        const evaluated = this.owner.evaluateExpressions(node, runtimeAttrs);
        requireNoScriptAttributes(node, evaluated);
        const [tag, attrs] = super._handleMeta(node, evaluated);
        requireStyleClassAttributes(node, attrs);
        return node._getMeta('subbuilder') ? [tag, svgNames(boundaryAttributes(attrs))] : [tag, attrs];
    }

    /** `_meta`, binding attributes and null values out; SVG kebab names; Gramlot names. */
    adaptAttrs(attrs) {
        const {_meta, ...rest} = attrs;
        return domNames(svgNames(super.adaptAttrs(withoutNullValues(withoutBindingAttributes(rest)))));
    }

    /** The owner's DOM element under the live renderer; otherwise the SVG string, `_text` as node text. */
    renderedItem(node, item, runtimeAttrs, opts = {}) {
        if (this.owner.renderType === 'object') return this.owner.renderedItem(node, item, runtimeAttrs, opts);
        const {_text, ...attrs} = runtimeAttrs;
        item = this.owner.expressionValue(node, item);
        if (Array.isArray(item) && _text != null) item = [this._escapeText(textValue(_text)), ...item];
        return super.renderedItem(node, item, attrs, opts);
    }
}
