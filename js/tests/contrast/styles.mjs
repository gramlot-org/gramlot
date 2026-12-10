/** Solid paints in the real menu fixture. These diagnostics are separate from axe's text rule. */
export async function inspectMenuStyles(page) {
    return page.locator('gramlot-menu-line button:visible, gramlot-drop-down-button button:visible')
        .evaluateAll(async buttons => {
            const observations = [];
            const canvas = (size) => {
                const node = document.createElement('canvas');
                node.width = node.height = size;
                return node.getContext('2d', {willReadFrequently: true});
            };
            const sample = canvas(32);
            const pair = canvas(2);
            const hex = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
            const luminance = rgb => rgb.map(c => c / 255)
                .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
                .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);

            // Standard monochrome SVGs use ButtonText inside the image, independent of the
            // surrounding span's color. Read a solid stroke away from antialiased edges.
            async function iconColor(image) {
                await image.decode();
                sample.clearRect(0, 0, 32, 32);
                sample.drawImage(image, 0, 0, 32, 32);
                const pixels = sample.getImageData(0, 0, 32, 32).data;
                for (let i = 0; i < pixels.length; i += 4) {
                    if (pixels[i + 3] === 255) return 'rgb(' + pixels.slice(i, i + 3).join(',') + ')';
                }
                throw new Error('No solid stroke in menu icon');
            }

            // Composite foreground and adjacent background side by side, from the inside
            // out. Opacity applies to each group after its own background has been painted.
            function colors(element, paint, skipBackground) {
                pair.clearRect(0, 0, 2, 1);
                pair.globalCompositeOperation = 'source-over';
                pair.fillStyle = paint;
                pair.fillRect(0, 0, 1, 1);
                for (let node = element; node; node = node.assignedSlot || node.parentElement || node.getRootNode().host) {
                    const css = getComputedStyle(node);
                    pair.globalCompositeOperation = 'destination-over';
                    if (node !== skipBackground) {
                        pair.fillStyle = css.backgroundColor;
                        pair.fillRect(0, 0, 2, 1);
                    }
                    if (css.opacity !== '1') {
                        pair.globalCompositeOperation = 'destination-in';
                        pair.fillStyle = 'rgba(0,0,0,' + css.opacity + ')';
                        pair.fillRect(0, 0, 2, 1);
                    }
                    if (node.matches(':popover-open')) break;
                }
                pair.globalCompositeOperation = 'destination-over';
                pair.fillStyle = 'Canvas';
                pair.fillRect(0, 0, 2, 1);
                const pixels = Array.from(pair.getImageData(0, 0, 2, 1).data);
                const fg = pixels.slice(0, 3), bg = pixels.slice(4, 7);
                const a = luminance(fg), b = luminance(bg);
                return {foreground: hex(fg), background: hex(bg), ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05)};
            }

            for (const button of buttons) {
                const host = button.getRootNode().host;
                const toggle = button.matches('.choice-toggle');
                const selector = '#' + CSS.escape(host.id) + (toggle ? ' button.choice-toggle' : ' button#control');
                const state = {
                    disabled: button.disabled, hover: button.matches(':hover'),
                    focusVisible: button.matches(':focus-visible'),
                    checked: button.matches('[aria-checked=true]'), expanded: button.matches('[aria-expanded=true]')
                };
                function record(part, element, paint, skipBackground) {
                    observations.push({selector, part, ...state, ...colors(element, paint, skipBackground)});
                }
                const style = getComputedStyle(button);
                if (toggle) {
                    // The transparent split-button toggle overlays the caption button.
                    record('arrow', host.shadowRoot.querySelector('#control'), getComputedStyle(button, '::after').borderInlineEndColor);
                } else if (host.localName === 'gramlot-drop-down-button') {
                    record('text', button, style.color);
                } else {
                    for (const [part, name] of [['text', 'caption'], ['check', 'check'], ['arrow', 'arrow']]) {
                        const element = button.querySelector('.menu-' + name);
                        if (!element.textContent || !element.checkVisibility({visibilityProperty: true})) continue;
                        const css = getComputedStyle(element);
                        // Toolbar arrows are triangles painted with a border.
                        record(part, element, css.borderTopStyle === 'solid' ? css.borderTopColor : css.color);
                    }
                }
                const image = button.querySelector('.icon img');
                if (image) {
                    if (image.checkVisibility({visibilityProperty: true})) record('icon', image, await iconColor(image));
                    else {
                        const tint = image.nextElementSibling;
                        record('icon', tint, getComputedStyle(tint).backgroundColor, tint);
                    }
                }
                if (state.focusVisible && style.outlineStyle !== 'none') {
                    record('outline', button, style.outlineColor, parseFloat(style.outlineOffset) >= 0 ? button : null);
                }
                if (button.matches('.menu-row,.toolbar-button') && (state.hover || state.focusVisible || state.checked || state.expanded)) {
                    record('highlight', button, style.backgroundColor, button);
                }
            }
            return observations;
        });
}
