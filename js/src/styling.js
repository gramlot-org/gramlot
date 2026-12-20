import hostedIcons from '../themes/gramlot-index/phosphor/names.json' with {type:'json'};
import {hostedIconUrl} from './icons.js';
import iconWeights from './phosphor-icon-weights.json' with {type:'json'};
import {themeTokens, paletteStyles, themeProfiles} from './index-page-styles.js';

export const stylingDefaults = Object.freeze({
    'styling.weight':0, 'styling.iconWeight':0, 'styling.roundness':0, 'styling.elevation':0,
    'styling.transparency':0, 'styling.contrast':0, 'styling.saturation':0, 'styling.borders':2,
});

// Keep the active palette's relative luminance when moving towards gray or the gamut boundary.
function saturate(hex, step) {
    const channels = hex.match(/../g).map(pair => parseInt(pair,16) / 255)
        .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    const y = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
    const gain = Math.min(1 + step / 4, ...channels.map(c =>
        c === y ? Infinity : (c > y ? 1 - y : -y) / (c - y)));
    return '#' + channels.map(c => y + (c - y) * gain)
        .map(c => c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)
        .map(c => Math.round(255 * c).toString(16).padStart(2,'0')).join('');
}

function accents(palette, step, themeName = 'base') {
    // Preserve the generated light, system and explicit dark selectors, projecting only accent roles.
    return (paletteStyles[palette] || themeProfiles[themeName].palette || themeTokens).replace(/--[\w-]+:[^;]+;/g, declaration =>
        declaration.match(/^--gramlot-color-(?:on-|inverse-)?(?:primary|secondary|tertiary)\b/)
            ? declaration.replace(/#([\da-f]{6})/i, (_, hex) => saturate(hex, step)) : '')
        .replace(/color-scheme: (?:light|dark);/g, '').replace(/\s+\n/g,'\n');
}

/** The Phosphor drawing of each standard icon for the weight step: Thin at −4 and −3, Light at −2 and −1, Bold
 * above zero. Under a theme root, every hosted icon (its file or the asset of setHostedIconAssets); without one, the
 * base names, embedded (gramlot-org/gramlot#298). */
function symbols(step, themeRoot, document) {
    const style = step < -2 ? 'thin' : step < 0 ? 'light' : 'bold';
    const url = name => themeRoot != null ? hostedIconUrl(document, themeRoot, name, style) : iconWeights[name][style];
    return Object.keys(themeRoot != null ? hostedIcons : iconWeights).map(name =>
        '--gramlot-comp-icon-image-' + name + ':url(' + JSON.stringify(url(name)) + ');').join('\n');
}

/** The CSS of the styling settings. `document` gives the assets of setHostedIconAssets to the weighted icons. */
export function stylingStyles(values, themeRoot, document = null) {
    const weight = values['styling.weight'], corners = values['styling.roundness'];
    const depth = values['styling.elevation'], transparency = values['styling.transparency'];
    const contrast = values['styling.contrast'], saturation = values['styling.saturation'];
    const rules = [];
    if (weight) {
        for (const [,role,initial] of themeTokens.matchAll(/(--gramlot-sys-typescale-[\w-]+-weight): (\d+);/g)) {
            rules.push(role + ':' + Math.min(900, Number(initial) + weight * 50) + ';');
        }
    }
    const iconWeight = values['styling.iconWeight'];
    if (iconWeight) rules.push(symbols(iconWeight, themeRoot, document));
    if (corners) {
        for (const [,role,initial] of themeTokens.matchAll(/(--gramlot-sys-shape-corner-[\w-]+): (\d+)px;/g)) {
            if (initial !== '0' && !role.endsWith('-full')) {
                const radius = Math.min(24, Number(initial) * (1 + corners / 4) ** 2);
                rules.push(role + ':' + radius + 'px;');
            }
        }
        if (corners < 0) for (const component of ['tree','tab-bar']) {
            rules.push('--gramlot-comp-' + component + '-shape:var(--gramlot-sys-shape-corner-medium);');
        }
    }
    if (depth) {
        for (const [,role,initial] of themeTokens.matchAll(/(--gramlot-sys-elevation-level\d): (\d+)px;/g)) {
            rules.push(role + ':' + Number(initial) * (1 + depth / 4) + 'px;');
        }
        if (depth > 0) rules.push('--gramlot-comp-button-shadow:var(--gramlot-sys-elevation-shadow-1);',
            '--gramlot-comp-header-shadow:var(--gramlot-sys-elevation-shadow-2);');
    }
    if (transparency) {
        rules.push('--gramlot-window-backdrop:color-mix(in srgb,var(--gramlot-color-bg-mask) ' + (32 - transparency * 6) + '%,transparent);');
        for (const [component,surface] of [['dialog','bg-elevated'],['menu','bg-container']]) {
            rules.push('--gramlot-comp-' + component + '-container-color:color-mix(in srgb,var(--gramlot-color-' +
                surface + ') ' + (100 - Math.max(0,transparency) * 4) + '%,transparent);');
        }
    }
    const mix = strength => 'color-mix(in srgb,var(--gramlot-color-text) ' + strength + '%,var(--gramlot-color-bg-container))';
    if (contrast) {
        rules.push('--gramlot-border:' + mix(24 + contrast * 5) + ';',
            '--gramlot-border-control:' + mix(66 + contrast * 3) + ';',
            '--gramlot-text-secondary:' + mix(80 + contrast * 3) + ';');
    }
    const borders = values['styling.borders'];
    if (borders !== 2) {
        rules.push('--gramlot-border-width:' + [0, .5, 1, 2, 3][borders] + 'px;');
        // Some engines round a half pixel up even at 2x. Keep this step visually distinct.
        if (borders === 1) {
            const line = contrast ? mix(24 + contrast * 5) : 'var(--gramlot-color-border-secondary)';
            const control = contrast ? mix(66 + contrast * 3) : 'var(--gramlot-color-border)';
            rules.push('--gramlot-border:color-mix(in srgb,' + line + ' 55%,transparent);',
                '--gramlot-border-control:color-mix(in srgb,' + control + ' 55%,transparent);');
        }
    }
    return (saturation ? accents(values.palette, saturation, values.themeName) : '') +
        (rules.length ? '\n@layer gramlot.tokens { :root {\n' + rules.join('\n') + '\n} }' : '');
}
