/**
 * Chart colours from the theme tokens. Each engine reads the UI font and colors for the chart background,
 * the text, the axes and the grid. A token that the page does not define keeps the value of CHART_THEME.
 */
export const CHART_THEME=Object.freeze({background:'#ffffff',text:'#333333',axis:'#333333',grid:'#e5e7eb',fontFamily:'Roboto, sans-serif'});

export const CHART_THEME_TOKENS=Object.freeze({background:'--gramlot-surface',text:'--gramlot-ink',axis:'--gramlot-text-secondary',grid:'--gramlot-border',fontFamily:'--gramlot-font-ui'});

/** Read the chart colours from the computed style of `element`, at the draw. */
export function chartTheme(element) {
    const style=element.ownerDocument.defaultView.getComputedStyle(element);
    return Object.fromEntries(Object.entries(CHART_THEME_TOKENS)
        .map(([role,token])=>[role,style.getPropertyValue(token).trim() || CHART_THEME[role]]));
}
