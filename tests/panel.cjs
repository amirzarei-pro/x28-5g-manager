const assert=require('assert').strict;

// Every action must present an in-panel choice before the simulated write.
async function decide(page,trigger,accept=true){
 const dialog=page.locator('dialog.xm-confirm[open]');
 await trigger.click();
 await dialog.waitFor();
 const cancel=dialog.getByRole('button',{name:'انصراف',exact:true});
 assert(await cancel.evaluate(b=>b===document.activeElement));
 assert.equal(await dialog.locator('img,script').count(),0);
 const box=await dialog.boundingBox(),viewport=page.viewportSize();
 assert(Math.abs(box.x+box.width/2-viewport.width/2)<2);
 assert(Math.abs(box.y+box.height/2-viewport.height/2)<2);
 assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
 await (accept?dialog.locator('.primary'):cancel).click();
 await page.locator('dialog.xm-confirm').waitFor({state:'detached'});
}

async function openPreview(page){
 const url='http://127.0.0.1/x28-preview';
 await page.route(url,r=>r.fulfill({path:'dist/X28-5G-Manager-preview.html'}));
 await page.goto(url,{timeout:15000});
}

module.exports={decide,openPreview};
