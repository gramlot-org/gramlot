/** Two native content panes in reading order. Source owns the artwork and actions. */
import {defineComponent} from './registry.js';
import {Container} from './container.js';

export const WelcomePane = defineComponent({
    name: 'welcomePane', tag: 'gramlot-welcome-pane', base: Container, subTags: '*',
    doc: 'Place an introduction and an action pane in two contentPane children. The panes stack in source order at narrow widths.',
    examples: [{
        title: 'Resume a project from Home',
        build(pane) {
            const welcome = pane.welcomePane({datapath:'home', aria_label:'Home'});
            welcome.dataSetter({destination_path:'.recent.notes', value:null, title:'Notes', icon:'folder'});
            const lead = welcome.contentPane();
            lead.h1('Workspace');
            lead.p('Continue editing a project.');
            lead.p('^.active');
            const work = welcome.contentPane();
            work.h2('Recent projects');
            work.navigationList({storepath:'.recent', selectedPath:'^.active', aria_label:'Recent projects'});
        }
    }],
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
