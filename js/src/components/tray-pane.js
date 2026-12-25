import {navigationText} from './navigation-messages.js';
import {Bag} from '@genrojs/bag';
/** Window cards own their layer and zoom controls. */
import {defineComponent} from './registry.js';
import {trayDefinition} from './tray-base.js';
import {createTraySettings} from './tray-settings.js';

export const TrayPane = defineComponent({
    ...trayDefinition, examples:[{
        title: "Arrange a card on the tray",
        build(pane) {
            pane.dataSetter({destination_path:'.layout',value:new Bag()});
            const tray = pane.trayPane({storepath:'.layout',height:'180px'});
            tray.div('Research',{node_label:'topic',lbl:'Topic'});
        }
    }],
    name:'trayPane', tag:'gramlot-tray-pane',
    implementation: Base => class WindowTray extends Base {
        #settings = new Map();

        static projectChild(box, attrs, context) {
            const result = super.projectChild(box, attrs, context);
            const settings = box.labelbox.traySettings ??= createTraySettings(box);
            for (const [key, {button}] of Object.entries(settings.controls)) {
                button.title = key === 'layer' ? navigationText(box.ownerDocument, 'Layer for {label}', {label: attrs.lbl ?? context.label}) : navigationText(box.ownerDocument, 'Zoom for {label}', {label: attrs.lbl ?? context.label});
                button.setAttribute('aria-label', button.title);
            }
            return {...result, lbl_variant:result.lbl_variant ?? 'card'};
        }

        projectCards() {
            super.projectCards();
            for (const [box, settings] of this.#settings) {
                if (box.parentElement === this) continue;
                settings.remove();
                this.#settings.delete(box);
            }
            for (const box of this.children) {
                const settings = box.labelbox.traySettings;
                const row = this.rowForCard(box);
                for (const [key, {button}] of Object.entries(settings.controls)) {
                    button.hidden = this.parameters.locked;
                    if (button.hidden && row.getItem(`settings.${key}Open`) === true)
                        row.setItem(`settings.${key}Open`, false);
                    button.onclick = () => {
                        if (!this.parameters.locked) settings.open(this.rowForCard(box), key);
                    };
                }
                settings.mount(this, () => this.rowForCard(box), (key, value) => {
                    if (!this.parameters.locked) this.rowForCard(box).setItem(key, value);
                });
                settings.project(row);
                this.#settings.set(box, settings);
            }
        }

        disconnectedCallback() {
            for (const settings of this.#settings.values()) settings.remove();
            this.#settings.clear();
            super.disconnectedCallback();
        }
    }
});
