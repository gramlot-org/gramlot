/** Desktop spacing relative to Base. The touch layer retains its minimum targets. */
function densityStyle(n) {
    if (n === 0) return '';
    const pad = 2 + Math.ceil(n / 2);
    const gap = 4.5 + n / 2;
    return `@layer gramlot.tokens {
  :root {
    --gramlot-field-height: ${23 + n}px;
    --gramlot-field-padding: ${pad}px ${9 + n}px;
    --gramlot-button-height: ${23 + n}px;
    --gramlot-button-padding: ${pad}px ${10 + n}px;
    --gramlot-button-gap: ${5.5 + n / 2}px;
    --gramlot-button-icon-padding: ${gap}px;
    --gramlot-toolbar-gap: ${gap}px;
    --gramlot-tab-height: ${25 + n}px;
    --gramlot-tab-padding: ${pad}px ${10 + n}px;
    --gramlot-tab-strip-padding: ${3.5 + n / 2}px ${gap}px;
    --gramlot-tab-gap: ${3.5 + n / 2}px;
    --gramlot-search-height: ${25 + n}px;
    --gramlot-tree-row-height: ${26 + n}px;
    --gramlot-grid-row-height: ${25 + n}px;
    --gramlot-grid-header-height: ${27 + n}px;
    --gramlot-grid-group-height: ${24 + n}px;
    --gramlot-grid-cell-padding: ${3.5 + n / 2}px ${9 + n}px;
    --gramlot-label-gap: ${gap}px;
${[1,2,3,4,6,8,12].map(size => `    --gramlot-space-${size}: ${size * (3.75 + n / 4)}px;`).join('\n')}
  }
}`;
}

export const densityStyles = Object.fromEntries(Array.from({length:9}, (_, i) => [i - 4, densityStyle(i - 4)]));
