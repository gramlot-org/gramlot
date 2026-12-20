/** Desktop spacing relative to Base. The touch layer retains its minimum targets. */
export function densityStyle(n, x=0, y=0) {
    if (n === 0 && !x && !y) return '';
    const horizontal = value => Math.round(value*(100+x)*10)/1000;
    const vertical = value => Math.round(value*(100+y)*10)/1000;
    // Scale free space, never glyphs. Preserve room for the line of text.
    const height = base => Math.round((base + n + 2*(vertical(pad)-pad))*1000)/1000;
    const pad = 2 + Math.ceil(n / 2);
    const gap = 4.5 + n / 2;
    return `@layer gramlot.tokens {
  :root {
    --gramlot-field-height: ${height(23)}px;
    --gramlot-field-padding: ${vertical(pad)}px ${horizontal(9 + n)}px;
    --gramlot-button-height: ${height(23)}px;
    --gramlot-button-padding: ${vertical(pad)}px ${horizontal(10 + n)}px;
    --gramlot-button-gap: ${horizontal(5.5 + n / 2)}px;
    --gramlot-button-icon-padding: ${gap}px;
    --gramlot-toolbar-gap: ${horizontal(gap)}px;
    --gramlot-tab-height: ${height(25)}px;
    --gramlot-tab-padding: ${vertical(pad)}px ${horizontal(10 + n)}px;
    --gramlot-tab-strip-padding: ${vertical(3.5 + n / 2)}px ${horizontal(gap)}px;
    --gramlot-tab-gap: ${horizontal(3.5 + n / 2)}px;
    --gramlot-search-height: ${height(25)}px;
    --gramlot-tree-row-height: ${height(26)}px;
    --gramlot-grid-row-height: ${height(25)}px;
    --gramlot-grid-header-height: ${height(27)}px;
    --gramlot-grid-group-height: ${height(24)}px;
    --gramlot-grid-cell-padding: ${vertical(3.5 + n / 2)}px ${horizontal(9 + n)}px;
    --gramlot-label-gap: ${horizontal(gap)}px;
${[1,2,3,4,6,8,12].map(size => `    --gramlot-space-${size}: ${size * (3.75 + n / 4)}px;`).join('\n')}
  }
}${x || y ? `
@layer gramlot.touch {
  :root[data-gramlot-touch="on"] {--gramlot-field-padding:${vertical(8)}px ${horizontal(10)}px}
  @media (pointer:coarse) {
    :root:not([data-gramlot-touch="off"]) {--gramlot-field-padding:${vertical(8)}px ${horizontal(10)}px}
  }
}` : ''}`;
}

export const densityStyles = Object.fromEntries(Array.from({length:9}, (_, i) => [i - 4, densityStyle(i - 4)]));
