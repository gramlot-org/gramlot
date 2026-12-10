import {SVG_NS} from './renderer/attributes.js';

/** Build the same weighted Material image for themes and icon previews. */
export function materialIconAsset(paths, weight) {
    const svg = '<svg xmlns="' + SVG_NS + '" viewBox="' + (paths.viewBox ?? '0 -960 960 960') + '" style="color-scheme:light dark" fill="ButtonText"><path d="' + paths[weight] + '"/></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
