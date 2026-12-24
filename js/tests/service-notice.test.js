import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {ServiceNotice} from '../src/binding/service-notice.js';

test('reconnection notices keep English defaults on an Italian page', t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLElement.prototype.showPopover = function () {};
    const app = new Gramlot({document:window.document, transport:false, locale:'it-IT'});
    const notice = new ServiceNotice(app);
    t.after(() => { notice.clear(); app.dispose(); window.close(); });
    const builder = new GramlotBuilder();
    builder.root.div('Page');
    app.src.startSource(builder.toTytx());
    notice.show(true);
    const dialog = window.document.querySelector('[role="alertdialog"]');
    assert.equal(dialog.querySelector('strong').textContent, 'Server temporarily unavailable');
    assert.equal(dialog.querySelector('p').textContent, 'Please wait while we reconnect.');
    notice.show(false);
    assert.equal(window.document.querySelector('[role="status"]').textContent, 'You can continue.');
});
