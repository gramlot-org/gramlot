import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    main(root) {
        root.div({id:'detail'}).remote('details', {name:'Ada'});
    }
    details(root, {name}) {
        const pane = root.div({datapath:'customer'});
        pane.textbox({id:'later',value:'^.name',default:name,lbl:'Customer'});
    }
}
Page.registerSource('details');
