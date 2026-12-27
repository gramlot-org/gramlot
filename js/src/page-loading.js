/* @ts-self-types="./page-loading.d.ts" */
/**
 * The static CSS of a page held during its start (issue #126). The server writes it in the starting HTML, with the
 * marker `data-gramlot-loading="hidden"` on the document element, so the first frame already holds the page;
 * `PageBootstrap` writes it when the HTML does not carry it. No browser or server import: the browser runtime, the
 * JavaScript server and the build that prepares the same text for the Python server import this module.
 */

/**
 * Static trusted CSS of a held page, exported so hosts can authorize its exact CSP hash. The marker
 * `data-gramlot-loading` on the document element: `hidden` makes the body transparent and inert to the pointer,
 * `waiting` also marks the time of the loading indicator, `revealing` fades the body in. The loading indicator (a
 * turning ring, as in legacy GenroPy) shows in `hidden` and `waiting` after a delay of 300 ms set in CSS, so it
 * shows before the JavaScript arrives and a fast page never shows it. The body keeps its layout and its
 * visibility: a frame that waits for a visible box loads during the hold.
 */
export const pageLoadingStyle = `
:root[data-gramlot-loading="hidden"] body,:root[data-gramlot-loading="waiting"] body{opacity:0;pointer-events:none;}
:root[data-gramlot-loading="revealing"] body{animation:gramlot-loading-reveal .4s ease-out;}
@keyframes gramlot-loading-reveal{from{opacity:0;}}
:root[data-gramlot-loading="hidden"]::after,:root[data-gramlot-loading="waiting"]::after{content:'';position:fixed;top:50%;left:50%;box-sizing:border-box;width:2rem;height:2rem;margin:-1rem 0 0 -1rem;border:3px solid var(--gramlot-text-secondary,#888);border-top-color:transparent;border-radius:50%;opacity:0;animation:gramlot-loading-appear 0s .3s forwards,gramlot-loading-spin .8s linear infinite;}
@keyframes gramlot-loading-appear{to{opacity:1;}}
@keyframes gramlot-loading-spin{to{transform:rotate(360deg);}}
`;

// Runs synchronously in the head, before modules or stylesheets can delay the
// first paint. Only borrow the scheme during loading. PageTheme owns the full
// preference, validates it against the page catalogue and handles later changes.
export const loadingThemeScript = `(() => {
    try {
        let theme;
        if (parent !== window) {
            const owner = parent.document.documentElement.dataset;
            theme = owner.theme ?? owner.gramlotLoadingTheme;
        } else {
            const group = document.currentScript.dataset.themeGroup;
            const key = group == null ? location.pathname : 'group:' + group;
            const saved = JSON.parse(localStorage.getItem('gramlot.index.theme:' + key));
            if (typeof saved?.style?.name === 'string' && saved.style.name) theme = saved.theme;
        }
        if (theme === 'light' || theme === 'dark') document.documentElement.dataset.gramlotLoadingTheme = theme;
    } catch {
        // Cross-origin parent, blocked storage or damaged preference: use system colors.
    }
})();`;

/**
 * The CSS of the theme mode and the theme background of a held page: the background `light` (a CSS colour) with
 * the light mode of the system, `dark` with the dark mode. It applies only while the marker `data-gramlot-loading`
 * is on the document element; then the body background of the theme shows. The build prepares this text for each
 * core theme (`themeBackgroundStyles`).
 */
export function themeBackgroundStyle(light, dark) {
    const root = ':root[data-gramlot-loading]';
    return `${root}{color-scheme:light dark;background:light-dark(${light},${dark});}` +
        `${root}[data-gramlot-loading-theme="light"],${root}[data-theme="light"]{color-scheme:light;}` +
        `${root}[data-gramlot-loading-theme="dark"],${root}[data-theme="dark"]{color-scheme:dark;}`;
}
