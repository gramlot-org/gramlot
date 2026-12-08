import {build} from 'esbuild';

// Material Color Utilities 0.4.0 uses extensionless relative ESM imports.
// Bundle it only for this Node generator, without writing or shipping any JS.
const {outputFiles} = await build({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['@material/material-color-utilities'],
    bundle: true, write: false, format: 'esm', platform: 'node',
});
const {Hct, SchemeTonalSpot, SchemeVibrant, SchemeMonochrome, argbFromHex, hexFromArgb} =
    await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// Settings names are independent of standalone profile names. Blue lives in Base.
export const materialPalettes = {
    default: {seed:'#0090ff', variant:'vibrant'},
    indigo: {seed:'#4635ff', variant:'vibrant'},
    purple: {seed:'#ab24da', variant:'vibrant'},
    green: {seed:'#098038', variant:'vibrant'},
    teal: {seed:'#007f86', variant:'vibrant'},
    orange: {seed:'#ff8300', variant:'vibrant'},
    red: {seed:'#ef003f', variant:'vibrant'},
    neutral: {seed:'#7a7a7a', variant:'monochrome'},
};
const schemes = {tonalSpot:SchemeTonalSpot, vibrant:SchemeVibrant, monochrome:SchemeMonochrome};

// Google Material 3 34.0.21, excluding background, on-background and both surface tints.
const roles = [
    'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer', 'inversePrimary',
    'primaryFixed', 'primaryFixedDim', 'onPrimaryFixed', 'onPrimaryFixedVariant',
    'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
    'secondaryFixed', 'secondaryFixedDim', 'onSecondaryFixed', 'onSecondaryFixedVariant',
    'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
    'tertiaryFixed', 'tertiaryFixedDim', 'onTertiaryFixed', 'onTertiaryFixedVariant',
    'error', 'onError', 'errorContainer', 'onErrorContainer',
    'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant', 'surfaceDim', 'surfaceBright',
    'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh',
    'surfaceContainerHighest', 'inverseSurface', 'inverseOnSurface', 'outline', 'outlineVariant',
    'shadow', 'scrim',
];

/** Resolve one palette and mode into static sRGB CSS custom properties. */
export function materialColors(seed, dark, variant) {
    if (typeof seed !== 'string' || !/^#[0-9a-f]{6}$/i.test(seed)) throw new TypeError('Expected a #RRGGBB seed');
    if (typeof dark !== 'boolean') throw new TypeError('Expected a boolean dark mode');
    if (typeof variant !== 'string' || !Object.hasOwn(schemes, variant)) throw new TypeError('Expected a Material scheme variant');
    // Monochrome's default tertiary container drops below 4.5:1 under a pressed state layer.
    const contrast = variant === 'monochrome' ? .65 : 0;
    const palette = new schemes[variant](Hct.fromInt(argbFromHex(seed)), dark, contrast);
    const colors = {};
    for (const role of roles) {
        const name = role.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
        colors['--md-sys-color-' + name] = hexFromArgb(palette[role]);
    }
    // Status meaning stays stable as the application changes its brand color.
    for (const [name, source] of [['success', '#2e7d32'], ['warning', '#ffb300']]) {
        const status = new SchemeTonalSpot(Hct.fromInt(argbFromHex(source)), dark, 0);
        colors[`--gramlot-sys-color-${name}`] = hexFromArgb(status.primary);
        colors[`--gramlot-sys-color-on-${name}`] = hexFromArgb(status.onPrimary);
        colors[`--gramlot-sys-color-${name}-container`] = hexFromArgb(status.primaryContainer);
        colors[`--gramlot-sys-color-on-${name}-container`] = hexFromArgb(status.onPrimaryContainer);
    }
    return colors;
}
