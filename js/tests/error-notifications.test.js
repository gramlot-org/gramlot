import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, RpcError} from '../src/index.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t) {
    const {window}=new JSDOM('<main id="gramlot-root"></main><input id="outside">',{runScripts:'dangerously'});
    window.HTMLElement.prototype.showPopover=function(){this.setAttribute('data-open','');};
    const app=new Gramlot({document:window.document,transport:false});
    t.after(()=>{app.dispose();window.close();});
    return {app,window,document:window.document};
}

test('error notice is nonmodal, safe text, expandable, deduplicated and dismissible through Source',async t=>{
    const {app,document}=fixture(t),input=document.getElementById('outside');input.focus();
    const error=new Error('<img src=x onerror="window.attack=1">',{cause:new Error('Transport failed')});
    app.src.binding.reportError(error,'Content could not be loaded');
    app.src.binding.reportError(error,'Content could not be loaded');
    await settle();
    const panel=document.querySelector('.gramlot-error-notifications');
    assert.equal(panel.getAttribute('popover'),'manual');assert.equal(panel.hasAttribute('data-open'),true);
    assert.equal(document.activeElement,input);assert.equal(document.querySelector('dialog'),null);
    assert.equal(panel.querySelectorAll('article').length,1);assert.equal(panel.querySelector('img'),null);
    assert.equal(panel.querySelector('p').textContent,error.message);
    const details=panel.querySelector('details');assert.equal(details.open,false);
    details.querySelector('summary').click();assert.equal(details.open,true);
    assert.match(details.textContent,/Transport failed/);
    panel.querySelector('button').click();assert.equal(document.querySelector('.gramlot-error-notifications'),null);
    assert.equal(app.src.source.length,0);
    app.src.binding.reportError(new Error('Retry failed'),'Content could not be loaded');await settle();
    assert.match(document.querySelector('[role=alert]').textContent,/Retry failed/);
});

test('cancellation and queued errors after disposal produce no notification',async t=>{
    const {app,document,window}=fixture(t);
    app.src.binding.reportError(new Error('Remote cancelled',{cause:new window.DOMException('Cancelled','AbortError')}),'Content');
    await settle();assert.equal(document.querySelector('[role=alert]'),null);
    app.src.binding.reportError(new Error('Pending'),'Content');app.dispose();
    await settle();assert.equal(document.querySelector('[role=alert]'),null);
});


test('error text never becomes a pointer or an expression, including titles and details',async t=>{
    const {app,document,window}=fixture(t);app.data.setItem('secret','PRIVATE DATA');
    for(const message of ['^secret','=secret','==window.attack = 1','<img src=x onerror=attack()>::HTML']) {
        const error=new Error(message);error.stack=message;
        app.src.binding.reportError(error,message);await settle();
        const notice=document.querySelector('article');
        assert.equal(notice.querySelector('strong').textContent,message);
        assert.equal(notice.querySelector('p').textContent,message);
        assert.equal(notice.querySelector('pre').textContent,message);
        assert.doesNotMatch(notice.textContent,/PRIVATE DATA/);
        notice.querySelector('button').click();
    }
    assert.equal(window.attack,undefined);
});

test('nullish rejections are displayed without an unhandled exception',async t=>{
    const {app,document}=fixture(t);
    for(const error of [null,undefined]) app.src.binding.reportError(error,'Action failed');
    await settle();
    assert.deepEqual([...document.querySelectorAll('article p')].map(p=>p.textContent),['null','undefined']);
});

test('error bursts are bounded and dismissed errors stay quiet for this page',async t=>{
    const {app,document}=fixture(t);
    for(let i=0;i<500;i++)app.src.binding.reportError(new Error(`Failure ${i}`),'Action failed');
    await settle();
    assert.equal(document.querySelectorAll('article').length,5);
    assert.equal(document.querySelector('[role=status]').textContent,'495 additional errors');
    for(const button of document.querySelectorAll('article button'))button.click();
    assert.equal(document.querySelector('.gramlot-error-notifications'),null);
    app.src.binding.reportError(new Error('Failure 0'),'Action failed');await settle();
    assert.equal(document.querySelector('[role=alert]'),null);
    app.src.binding.reportError(new Error('New failure'),'Action failed');await settle();
    assert.equal(document.querySelectorAll('article').length,1);
});

test('notification controls use the page language and preserve literal diagnostics', async t => {
    const {app,document}=fixture(t);
    document.documentElement.lang='it';
    for (let i=0;i<6;i++) app.src.binding.reportError(new Error('^literal {#} '+i),'Title');
    await settle();
    const panel=document.querySelector('.gramlot-error-notifications');
    assert.equal(panel.getAttribute('aria-label'),'Notifiche di errore');
    assert.equal(panel.querySelector('button').getAttribute('aria-label'),'Ignora notifica');
    assert.equal(panel.querySelector('summary').textContent,'Dettagli');
    assert.equal(panel.querySelector('p').textContent,'^literal {#} 0');
    assert.equal(panel.querySelector('[role=status]').textContent,'1 altro errore');
    app.src.binding.reportError(new Error('New'),'Title');
    await settle();
    assert.equal(panel.querySelector('[role=status]').textContent,'2 altri errori');
});

test('RPC notifications use public messages and retain separate literal diagnostics', async t => {
    const {app,document}=fixture(t);
    document.documentElement.lang='it';
    const report = (code, message) => {
        const error = new RpcError({code, name:'RemoteFailure', message});
        app.src.binding.reportError(error, 'Request');
        assert.equal(error.message, message);
    };
    for (const [code, expected] of [
        ['not_found','L’operazione richiesta non è disponibile.'],
        ['page_expired','La pagina è scaduta. Ricaricala per continuare.'],
        ['not_authenticated','Accedi per continuare.'],
        ['not_authorized','Non hai i permessi per eseguire questa operazione.'],
        ['invalid_request','Il server ha rifiutato la richiesta.'],
        ['application_error','Il server non ha potuto completare l’operazione.']
    ]) {
        const diagnostic = '^.secret {#} <img> ::[en] ' + code;
        report(code, diagnostic);
        report(code, diagnostic);
        await settle();
        const notice = document.querySelector('[role=alert]');
        assert.equal(document.querySelectorAll('article').length,1);
        assert.equal(notice.querySelector('strong').textContent,'Richiesta non riuscita');
        assert.equal(notice.querySelector('p').textContent,expected);
        assert.equal(notice.querySelector('details').open,false);
        assert.ok(notice.querySelector('pre').textContent.includes(diagnostic));
        assert.equal(notice.querySelector('img'),null);
        notice.querySelector('button').click();
        report(code, diagnostic);
        await settle();
        assert.equal(document.querySelector('[role=alert]'),null);
    }
    report('application_error','First');
    report('application_error','Second');
    await settle();
    assert.equal(document.querySelectorAll('article').length,2);
});
