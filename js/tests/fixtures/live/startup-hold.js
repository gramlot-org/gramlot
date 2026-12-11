// A page with two startup calls in sequence: the result of the first triggers the second (issue #126).
import {Page as BasePage} from '@gramlot/gramlot/page';

const pause = ms => new Promise(done => setTimeout(done, ms));

export class Page extends BasePage {
    static title = 'Startup hold';

    main(root) {
        const box = root.div({datapath: 'startup'});
        box.div('^.status', {id: 'status'});
        box.div('^.detail', {id: 'detail'});
        box.dataRpc({method: 'load_status', result_path: '.status', _onStart: true});
        box.dataRpc({method: 'load_detail', result_path: '.detail', status: '^.status'});
    }

    async load_status() {
        await pause(500);
        return 'ready';
    }

    async load_detail({status}) {
        await pause(200);
        return `detail of ${status}`;
    }
}
Page.registerEndpoint('load_status');
Page.registerEndpoint('load_detail');
