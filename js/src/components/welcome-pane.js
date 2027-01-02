/** Two native content panes in reading order. Source owns the artwork and actions. */
import {defineComponent} from './registry.js';
import {Container} from './container.js';

export const WelcomePane = defineComponent({
    name: 'welcomePane', tag: 'gramlot-welcome-pane', base: Container, subTags: '*',
    css: `
        .control-box {
            display:flex; flex-wrap:wrap; align-items:center;
            max-inline-size:76rem; margin-inline:auto; overflow-wrap:anywhere;
            padding:clamp(.75rem,3%,2.5rem); gap:var(--gramlot-space-6,1.5rem);
        }
        ::slotted(*) { flex:1.2 1 19rem; min-inline-size:0 }
        ::slotted(:first-child) { flex:1 1 16rem }
    `,
    implementation: Base => class WelcomePane extends Base {}
});
