import {Bag} from '@genrojs/bag';
/** Field cards expose editing handles only on the selection. */
import {defineComponent} from './registry.js';
import {trayDefinition} from './tray-base.js';

export const FormTrayPane = defineComponent({
    ...trayDefinition, examples:[{
        title: "Arrange a card on the tray",
        build(pane) {
            pane.dataSetter({destination_path:'.layout',value:new Bag()});
            const tray = pane.formTrayPane({storepath:'.layout',height:'180px'});
            tray.textbox({node_label:'topic',lbl:'Topic',value:'^.topic',default:'Research'});
        }
    }],
    name:'formTrayPane', tag:'gramlot-form-tray-pane',
    implementation: Base => class FormTray extends Base {
        projectCards() {
            super.projectCards();
            for (const box of this.children) {
                const hidden = !box.hasAttribute('data-selected');
                box.labelbox.rotationHandle.hidden = hidden;
                box.labelbox.resizeHandle.hidden = hidden;
                if (hidden && box.labelbox.closeButton) box.labelbox.closeButton.hidden = true;
            }
        }
    }
});
