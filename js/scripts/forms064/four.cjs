const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{for(const engine of [chromium,webkit]){
const b=await engine.launch();try{
 const p=await b.newPage({locale:'en-GB'});p.setDefaultTimeout(12000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().slice(0,100))})
 const url='http://127.0.0.1:8898/formdocumentstore'
 const rows=p.locator('tr[data-row]')
 const fields=p.locator('input:visible')
 for(const [i,d] of ['08/01/2026','14/02/2026','26/03/2026','30/04/2026'].entries()){
 await p.goto(url);await rows.nth(3).waitFor();assert.equal(await rows.count(),4)
 const k='TK-00'+(i+1)
 await rows.filter({hasText:k}).locator('td').first().dblclick()
 await p.locator('[data-kind=semaphore]').waitFor()
 const values=await fields.evaluateAll(xs=>xs.map(x=>x.value))
 console.log(engine.name(),values);assert.equal(values[0],k);if(i<3)assert.equal(values[1],d);console.log(await rows.nth(i).innerText())
 }
 for(const day of [(await fields.nth(1).inputValue()).startsWith('29')?'28':'29','30']){
 const date=fields.nth(1)
 await date.fill(day+'/04/2026');await date.press('Tab')
 await p.locator('[data-kind=semaphore][data-status=changed]').waitFor()
 await p.getByRole('button',{name:'Save',exact:true}).click()
 await p.locator('[data-kind=semaphore][data-status=changed]').waitFor({state:'hidden'})
 console.log('grid',await rows.nth(3).innerText())
 await p.reload();await rows.filter({hasText:'TK-004'}).locator('td').first().dblclick()
 await p.locator('[data-kind=semaphore]').waitFor();assert.equal(await fields.nth(1).inputValue(),day+'/04/2026')
 console.log(engine.name(),'saved and reopened',day)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
}})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1})
