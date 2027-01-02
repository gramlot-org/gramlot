import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    main(root) { root.gramlotCatalog({datapath:'catalog', width:'100%', height:'90vh'}); }
}
