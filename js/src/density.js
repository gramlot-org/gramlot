/** Desktop spacing relative to Base. The touch layer retains its minimum targets. */
function densityStyle(n) {
    if (n === 0) return '';
    const pad = Math.max(0, 1 + Math.floor(n / 2));
    const gap = 3 + n / 2;
    return `@layer gramlot.tokens {
  :root {
    --gramlot-field-height: ${20 + n}px;
    --gramlot-field-padding: ${pad}px ${6 + n}px;
    --gramlot-button-height: ${20 + n}px;
    --gramlot-button-padding: ${pad}px ${7 + n}px;
    --gramlot-button-gap: ${4 + n / 2}px;
    --gramlot-button-icon-padding: ${gap}px;
    --gramlot-toolbar-gap: ${gap}px;
    --gramlot-tab-height: ${22 + n}px;
    --gramlot-tab-padding: ${pad}px ${7 + n}px;
    --gramlot-tab-strip-padding: ${2 + n / 2}px ${gap}px;
    --gramlot-tab-gap: ${2 + n / 2}px;
    --gramlot-search-height: ${22 + n}px;
    --gramlot-tree-row-height: ${23 + n}px;
    --gramlot-grid-row-height: ${22 + n}px;
    --gramlot-grid-header-height: ${24 + n}px;
    --gramlot-grid-group-height: ${21 + n}px;
    --gramlot-grid-cell-padding: ${2 + n / 2}px ${6 + n}px;
    --gramlot-label-gap: ${gap}px;
${[1,2,3,4,6,8,12].map(size => `    --gramlot-space-${size}: ${size * (3 + n / 4)}px;`).join('\n')}
  }
}`;
}

export const densityStyles = Object.fromEntries(Array.from({length:9}, (_, i) => [i - 4, densityStyle(i - 4)]));
