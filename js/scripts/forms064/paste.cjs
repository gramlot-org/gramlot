const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:8898/paste');
    const editor=page.locator('#editor .ProseMirror');
    await editor.click();
    const ranges=await editor.evaluate(element=>{
        const data=new DataTransfer();
        data.setData('text/plain','<b>x</b>');
        element.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
        return document.getSelection().rangeCount;
    });
    await page.keyboard.type('!');
    await page.waitForFunction(()=>document.querySelector('#result')?.textContent==='<b>x</b>!',null,{timeout:10000});
    assert.deepEqual(errors,[]);
    assert.equal(ranges,1);
    assert.equal(await editor.locator('.markdown-html-inline').count(),2);
    console.log(engine.name(),'paste verified');
 } finally {await browser.close();}
}})().catch(e=>{console.error(e.message.slice(0,480));process.exitCode=1;});
