import assert from 'node:assert/strict';
import { AxeBuilder } from '@axe-core/playwright';

export async function scanContrast(page) {
    const results = await new AxeBuilder({page}).withRules('color-contrast').analyze();
    const nodes = rules => rules.flatMap(rule => rule.nodes.map(({target, any}) => ({
        // Playwright CSS locators pierce open shadow roots with a descendant selector.
        selector: target.flat().join(' '),
        message: any[0].message,
        ...any[0].data
    })));
    return {
        violations: nodes(results.violations),
        incomplete: nodes(results.incomplete),
        passes: nodes(results.passes)
    };
}

export function hasViolations(report) {
    return report.violations.length > 0;
}

// Keep intentional defects isolated from the real theme reports. axe marks
// identical colors as incomplete, so also exercise a measurable near-white pair.
export async function verifyDetection(browser) {
    const context = await browser.newContext();
    try {
        const page = await context.newPage();
        await page.setContent(`
            <style>
                button { color: white; background: black; }
                [data-theme="dark"] #poor { background: #fafafa; }
                [data-theme="dark"] #equal { background: white; }
            </style>
            <button id="poor">Save</button>
            <button id="equal">Cancel</button>
        `);
        await page.evaluate(() => document.documentElement.dataset.theme = 'light');
        const light = await scanContrast(page);
        assert.equal(hasViolations(light), false);
        assert.deepEqual(light.passes.map(node => node.selector).sort(), ['#equal', '#poor']);

        await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
        const dark = await scanContrast(page);
        assert.equal(hasViolations(dark), true);
        assert.deepEqual(dark.violations.map(node => node.selector), ['#poor']);
        assert.deepEqual(dark.incomplete.map(node => node.selector), ['#equal']);
        assert.equal(hasViolations({violations: [], incomplete: dark.incomplete}), false);
    } finally {
        await context.close();
    }
}
