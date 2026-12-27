/**
 * Static trusted CSS of a page held during its start, exported so hosts can authorize its exact CSP hash.
 * The marker `data-gramlot-loading` on the document element is `hidden`, `waiting` or `revealing` (fade-in);
 * the loading indicator shows in `hidden` and `waiting` after a CSS delay of 300 ms.
 */
export const pageLoadingStyle: string;
export const loadingThemeScript: string;
/** The CSS of the theme mode and the theme background of a held page: `light` and `dark` are CSS colours. */
export function themeBackgroundStyle(light: string, dark: string): string;
