const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{for(const engine of [chromium,webkit]){
const b=await engine.launch();try{
 const p=await b.newPage({locale:'en-GB'});p.setDefaultTimeout(12000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const rows=p.locator('tr[data-row]'),fields=p.locator('input:visible'),name=fields.nth(0),desc=fields.nth(2)
 const lamp=p.locator('[data-kind=semaphore]'), dialog=p.locator('dialog.gramlot-ask')
 const wait=async fn=>{await require('node:timers/promises').setTimeout(20);for(let n=0;n<70;n++){if(await fn())return;await require('node:timers/promises').setTimeout(40)}throw Error('timeout '+fn)}
 const go=(name,shift=true)=>p.getByRole('button',{name,exact:true}).click({modifiers:shift?['Shift']:[]})
 const key=n=>'TK-00'+n, file=n=>'docstore/'+key(n)+'.xml', xml=n=>fs.readFileSync(file(n),'utf8')
 await p.goto('http://127.0.0.1:8898/formdocumentstore');await rows.nth(3).waitFor()
 await rows.nth(1).locator('td').first().dblclick();await lamp.waitFor()
 let i=2;const mark=engine.name()+Date.now()
 for(const [command,dest] of [['Next',3],['Previous',2],['Last',4],['First',1]]){
 assert.equal(await name.inputValue(),key(i))
 const text=command+mark;await desc.fill(text)
 await go(command)
 await wait(async()=>await name.inputValue()===key(dest))
 assert.equal(await dialog.count(),0);assert.ok(xml(i).includes(text))
 console.log(engine.name(),command,i,dest,'saved');i=dest
 }
 const original=xml(1)
 await desc.fill('pending');await go('Next',false);await dialog.waitFor()
 await dialog.getByText('Cancel',{exact:true}).click();assert.equal(await desc.inputValue(),'pending')
 await name.fill('');await go('Next');await p.locator('[data-status=error]').waitFor()
 assert.equal(await name.inputValue(),'');assert.equal(await desc.inputValue(),'pending');assert.equal(xml(1),original);assert.equal(await dialog.count(),0)
 console.log('cancel, invalid ok')
 await name.fill(key(1));await name.press('Tab');await p.locator('[data-status=changed]').waitFor()
 const ext=original+'\n';fs.writeFileSync(file(1),ext)
 await go('Next');await p.locator('[data-status=error]').waitFor()
 assert.equal(await name.inputValue(),key(1));assert.equal(await desc.inputValue(),'pending');assert.equal(xml(1),ext)
 await lamp.click();console.log('conflict',await lamp.getAttribute('title'),(await p.locator('.notice:visible').innerText()).slice(0,100))
 assert.equal(await lamp.getAttribute('title'),'Save failed');assert.deepEqual(errors,[])
}finally{await b.close()}
}})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1})
