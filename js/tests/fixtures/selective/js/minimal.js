import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    main(root) { root.div('Ready', {id:'ready'}); }
}
