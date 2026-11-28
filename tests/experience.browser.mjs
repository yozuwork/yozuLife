// UI-only fixtures replace authentication and storage in intercepted browser requests.
// They never ship in the production bundle or contact the real database.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.YOZU_PLAYWRIGHT || 'playwright');
const base = process.env.YOZU_PREVIEW || 'http://127.0.0.1:5173/yozuLife/';
const out = process.env.YOZU_SCREENSHOTS || 'artifacts/experience';
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ channel:'chrome', headless:true });
const errors = [];
async function chooseCategory(dialog,name,value){
  const picker=dialog.locator(`[data-tag-select=${name}]`);
  await picker.locator('.tag-select-toggle').click();
  const input=picker.locator('[role=combobox]');
  await input.fill(value);await input.press('Enter');await input.press('Escape');
}

const page = await browser.newPage({ viewport:{width:1440,height:1000}, colorScheme:'light' });
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(base);
  await page.locator('.yl-auth').waitFor();
  await page.waitForTimeout(1000);
  await page.screenshot({path:`${out}/login-desktop.png`,fullPage:true});
  for (const width of [320,390,768,1024,1440]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `login overflow at ${width}`);
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`${out}/login-mobile.png`,fullPage:true});
  await page.emulateMedia({reducedMotion:'reduce'});
  const motion = await page.evaluate(async () => {
    const {loader} = await import('/yozuLife/src/v2/ui.js');
    const host = document.createElement('div');host.innerHTML=loader();document.body.append(host);
    const result=getComputedStyle(host.querySelector('.yl-loader-orbit')).animationName;host.remove();return result;
  });
  assert.equal(motion,'none');
  await page.emulateMedia({reducedMotion:'no-preference'});

  await page.route('**/src/lib/firebase.ts*', route => route.fulfill({contentType:'application/javascript',body:`
    export const auth={currentUser:{uid:'K6DbALyBPVdX8SkUf36TnyF20433',displayName:'Yozu',email:'yozu@example.test',photoURL:'/yozuLife/images/yozu-mark.svg'}};
    export const db={}; export const signInWithGoogle=async()=>{};
    export const signOutUser=async()=>{auth.currentUser=null;localStorage.setItem('qa-logged-out','1');location.reload();};
  `}));
  await page.route('**/src/v2/cloud-storage.js*', route => route.fulfill({contentType:'application/javascript',body:`
    export const ADMIN_UID='K6DbALyBPVdX8SkUf36TnyF20433';
    export const storage={getItem:key=>localStorage.getItem('qa:'+key),setItem:(key,value)=>localStorage.setItem('qa:'+key,value)};
    export const hasPendingChanges=()=>false;
    export const connectStorage=async()=>{window.yozuSyncStatus='已同步至雲端';};
  `}));
  await page.route('**/src/v2/auth-page.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace(/import\s*\{\s*onAuthStateChanged\s*\}\s*from\s*[^;]+;/, `const onAuthStateChanged=(auth,callback)=>setTimeout(()=>callback(localStorage.getItem('qa-logged-out')?null:auth.currentUser),0);`);
    await route.fulfill({response,body:source});
  });
  await page.setViewportSize({width:1440,height:1000});
  await page.reload();
  await page.locator('.card').first().click();
  const coverHost = page.locator('.detail-cover');
  await coverHost.locator('[data-edit]').click();
  // Use the same valid image fixture as the appearance checks below.
  const validFixture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  await coverHost.locator('[type=file]').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:validFixture});
  await page.waitForFunction(() => !document.querySelector('.detail-cover [data-save]').disabled);
  await coverHost.focus();
  await page.keyboard.press('ArrowLeft');
  await coverHost.locator('[data-fit]').selectOption('contain');
  await coverHost.locator('[data-save]').click();
  await page.reload();
  await coverHost.locator('.detail-cover-image').waitFor();
  assert.equal(await coverHost.locator('img').evaluate(el => el.style.objectPosition), '48% 50%');
  assert.equal(await coverHost.locator('img').evaluate(el => getComputedStyle(el).objectFit),'contain');
  assert.equal(await page.locator('.cover-action').count(), 0);
  await coverHost.locator('[data-edit]').click();
  await coverHost.evaluate(el => {
    const clipboardData = new DataTransfer(); clipboardData.setData('text/plain','https://example.com/cover.jpg');
    el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData}));
  });
  assert.equal(await coverHost.locator('[type=url]').inputValue(), 'https://example.com/cover.jpg');
  await coverHost.locator('[data-cancel]').click();
  assert.match(await coverHost.locator('img').getAttribute('src'), /^data:image/);
  await coverHost.locator('[data-edit]').click();
  await coverHost.locator('[data-remove]').click();
  await coverHost.locator('[data-save]').click();
  assert.equal(await coverHost.locator('img').isHidden(), true);
  await page.locator('#back').click();
  const screenId = await page.evaluate(() => JSON.parse(localStorage.getItem('qa:yozulife:v1')).sections.find(s=>s.feature==='screen-library').id);
  await page.evaluate(id=>location.hash=id,screenId);
  const library = page.locator('#screen-content');
  await library.locator('[data-add]').click();
  let workDialog = page.locator('.screen-dialog');
  await workDialog.locator('[name=title]').fill('Movie One');
  await chooseCategory(workDialog,'tags','sci-fi');
  await workDialog.locator('[data-add-watch]').click();
  await workDialog.locator('[data-watch-label]').nth(0).fill('Platform One');
  await workDialog.locator('[data-watch-url]').nth(0).fill('https://example.com/watch/1');
  await workDialog.locator('[data-add-watch]').click();
  await workDialog.locator('[data-watch-label]').nth(1).fill('Platform Two');
  await workDialog.locator('[data-watch-url]').nth(1).fill('https://example.org/watch/2');
  await workDialog.locator('[data-add-watch]').click();
  await workDialog.locator('[data-remove-watch]').last().click();
  assert.equal(await workDialog.locator('.work-watch-row').count(),2);
  await workDialog.locator('[data-watch-url]').nth(1).fill('javascript:alert(1)');
  await workDialog.locator('[type=submit]').first().click();
  assert.equal(await workDialog.isVisible(),true);
  assert.equal(await workDialog.locator('.work-link-open').nth(1).getAttribute('href'),null);
  await workDialog.locator('[data-watch-url]').nth(1).fill('https://example.org/watch/2');

  for(const width of [320,390,768,1440,1920]){
    await page.setViewportSize({width,height:1000});
    assert.equal(await workDialog.evaluate(el=>el.scrollWidth>el.clientWidth),false,`work editor overflow at ${width}`);
    assert.equal(Math.round((await workDialog.boundingBox()).width),width);
  }
  await page.setViewportSize({width:1440,height:1000});
  await workDialog.evaluate(el=>el.scrollTop=0);
  await page.screenshot({path:`${out}/work-editor-desktop.png`});
  await workDialog.locator('.work-watch-section').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/work-links-desktop.png`});

  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({colorScheme:'dark'});
  await workDialog.evaluate(el=>el.scrollTop=0);
  await page.screenshot({path:`${out}/work-editor-mobile.png`});
  await workDialog.locator('.work-watch-section').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/work-links-mobile.png`});
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await workDialog.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});

  await page.emulateMedia({colorScheme:'light'});
  await page.setViewportSize({width:1440,height:1000});

  await chooseCategory(workDialog,'countries','Testland');
  const countryPicker=workDialog.locator('[data-tag-select=countries]');
  await countryPicker.locator('.tag-select-toggle').click();
  await countryPicker.locator('[role=combobox]').fill('Secondland');
  await countryPicker.locator('[role=combobox]').press('Enter');
  assert.equal(await countryPicker.locator('.tag-select-chip').count(),2);
  await countryPicker.locator('[role=combobox]').press('Escape');
  assert.equal(await workDialog.isVisible(),true);
  await countryPicker.locator('[data-remove-tag="Secondland"]').click();
  assert.equal(await countryPicker.locator('.tag-select-chip').count(),1);

  await workDialog.locator('[name=file]').setInputFiles({name:'poster.png',mimeType:'image/png',buffer:validFixture});
  await page.waitForFunction(()=>!document.querySelector('.screen-dialog [type=submit]').disabled);
  await workDialog.locator('.work-cover-options summary').click();
  await workDialog.locator('[name=x]').fill('25');
  await workDialog.locator('[name=fit]').selectOption('contain');
  await workDialog.locator('[type=submit]').first().click();
  assert.equal(await library.locator('.screen-card').count(),1);
  await library.locator('[data-type]').nth(1).click();
  await library.locator('[data-add]').click();
  await workDialog.locator('[name=title]').fill('Series One');
  await chooseCategory(workDialog,'countries','Testland');
  await chooseCategory(workDialog,'tags','sci-fi');
  await workDialog.locator('[name=related]').check();
  await workDialog.locator('[type=submit]').first().click();
  assert.match(await library.locator('.screen-related').innerText(),/Movie One/);
  await page.reload();
  await library.locator('[data-type]').nth(1).click();
  assert.match(await library.locator('.screen-work-tags').innerText(),/sci-fi/);
  assert.match(await library.locator('.screen-work-countries').innerText(),/Testland/);
  await library.locator('[data-country-filter]').selectOption('Testland');
  assert.equal(await library.locator('.screen-card').count(),1);
  await library.locator('[data-countries]').click();
  await workDialog.locator('[data-old]').fill('Renamedland');
  await workDialog.locator('[type=submit]').first().click();
  assert.match(await library.locator('.screen-work-countries').innerText(),/Renamedland/);
  await library.locator('[data-type]').nth(0).click();
  assert.match(await library.locator('.screen-work-countries').innerText(),/Renamedland/);
  await library.locator('[data-countries]').click();
  await workDialog.locator('[data-remove-category]').click();
  await workDialog.locator('[type=submit]').first().click();
  assert.equal(await library.locator('.screen-work-countries button').count(),0);
  await library.locator('[data-type]').nth(1).click();
  assert.equal(await library.locator('.screen-work-countries button').count(),0);

  await library.locator('.screen-related button').click();
  assert.equal(await workDialog.locator('[name=title]').inputValue(),'Movie One');
  assert.equal(await workDialog.locator('.work-watch-row').count(),2);
  assert.equal(await workDialog.locator('[data-watch-url]').first().inputValue(),'https://example.com/watch/1');
  assert.equal(await workDialog.locator('.work-link-open').first().getAttribute('href'),'https://example.com/watch/1');
  assert.equal(await workDialog.locator('[name=x]').inputValue(),'25');
  assert.equal(await workDialog.locator('[name=fit]').inputValue(),'contain');
  assert.equal(await workDialog.locator('.screen-edit-cover img').evaluate(el=>getComputedStyle(el).objectFit),'contain');
  assert.equal(await workDialog.locator('[name=related]').isChecked(),true);
  await workDialog.locator('[data-cancel]').click();
  await library.locator('[data-tags]').click();
  await workDialog.locator('[data-old]').fill('space');
  await workDialog.locator('[type=submit]').first().click();
  assert.match(await library.locator('.screen-work-tags').innerText(),/space/);
  await library.locator('.screen-poster').click();
  await workDialog.locator('[data-delete]').click();
  await page.locator('dialog [data-confirm]').click();
  await workDialog.waitFor({state:'detached'});
  assert.equal(await library.locator('.screen-card').count(),0);
  await library.locator('[data-type]').nth(0).click();
  assert.equal(await library.locator('.screen-related button').count(),0);
  await library.locator('[data-type]').nth(2).click();
  await library.locator('[data-add]').click();
  await workDialog.locator('[name=title]').fill('Short One');
  await chooseCategory(workDialog,'tags','space');
  await workDialog.locator('[type=submit]').first().click();
  assert.equal(await library.locator('.screen-card').count(),1);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await library.evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await library.locator('.screen-poster').click();
  assert.equal(await workDialog.evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await page.setViewportSize({width:1440,height:1000});
  await workDialog.locator('[data-cancel]').click();
  await page.locator('#back').click();
  await page.evaluate(({screenId})=>{
    const key='qa:yozulife:screen-library:v1';
    const data=JSON.parse(localStorage.getItem(key));
    const sample=data.works[0];
    data.works=Array.from({length:12},(_,i)=>({...sample,id:`layout-${i}`,title:`Collection ${String(i+1).padStart(2,'0')}`,cover:new URL('images/quiet-landscape.svg',location.href).href,related:[]}));
    localStorage.setItem(key,JSON.stringify(data));
    location.hash=screenId;
  },{screenId});
  await page.reload();
  await library.locator('.screen-card').first().waitFor();
  assert.equal(await library.locator('[data-watching=all]').getAttribute('aria-pressed'),'true');
  await library.locator('[data-watching=active]').click();
  assert.equal(await library.locator('.screen-card').count(),0);
  await library.locator('[data-watching=all]').click();
  await library.locator('.screen-poster').first().click();
  await workDialog.locator('[name=status]').selectOption({index:1});
  await workDialog.locator('[type=submit]').first().click();
  await library.locator('[data-watching=active]').click();
  assert.equal(await library.locator('.screen-card').count(),1);
  await library.locator('[data-watching=all]').click();
  assert.equal(await library.locator('.screen-card').count(),12);

  const firstType=await library.locator('[data-type]').first().getAttribute('data-type');
  const fixtureType=await page.evaluate(()=>JSON.parse(localStorage.getItem('qa:yozulife:screen-library:v1')).works[0].type);
  if(firstType!==fixtureType)await library.locator('[data-type]').filter({hasText:fixtureType}).click();
  for(const width of [320,390,768,1024,1440,1920]){
    await page.setViewportSize({width,height:1000});
    assert.equal(await page.locator('#detail').evaluate(el=>el.scrollWidth>el.clientWidth),false,`collection overflow at ${width}`);
    const columns=await library.locator('.screen-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    if(width<=390)assert.equal(columns,2);
    if(width>=1440)assert.ok(columns>=5,`compact shelf columns at ${width}`);
    if([390,1440,1920].includes(width))await page.waitForTimeout(600);
    if([390,1440,1920].includes(width))await page.screenshot({path:`${out}/collection-${width}.png`,fullPage:true});
  }
  await library.locator('[data-density]').selectOption('large');
  const largeColumns=await library.locator('.screen-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  await library.locator('[data-density]').selectOption('small');
  const smallColumns=await library.locator('.screen-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.ok(smallColumns>largeColumns);
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('#back').click();
  await page.locator('#account-action').click();
  await page.locator('.yl-settings').waitFor();
  await page.waitForTimeout(350);
  await page.screenshot({path:`${out}/settings-desktop.png`,fullPage:true});
  const fixture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  for (const kind of ['background','avatar','icon']) {
    await page.locator(`[data-upload=${kind}]`).setInputFiles({name:'test.png',mimeType:'image/png',buffer:fixture});
    await page.waitForFunction(() => !document.querySelector('.yl-settings [type=submit]').disabled);
    assert.match(await page.locator('.yl-settings-message').innerText(), /儲存後/);
  }
  await page.locator('.yl-settings [type=range]').fill('0');
  await page.locator('.yl-settings [type=submit]').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('qa:yozulife:appearance:v1')));
  for (const kind of ['background','avatar','icon']) assert.match(saved[kind],/^data:image\//);
  assert.equal(saved.position,0);
  assert.match(await page.locator('link[rel=icon]').getAttribute('href'),/^data:image\//);
  assert.match(await page.locator('.yl-account-avatar').getAttribute('src'),/^data:image\//);
  await page.reload();
  assert.match(await page.locator('.yl-account-avatar').getAttribute('src'),/^data:image\//);
  await page.locator('#account-action').click();
  await page.locator('[data-reset=avatar]').click();
  await page.locator('[data-cancel]').click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('qa:yozulife:appearance:v1')).avatar), saved.avatar);

  await page.setViewportSize({width:390,height:844});
  await page.locator('#mobile-account-action').click();
  await page.waitForTimeout(350);
  await page.screenshot({path:`${out}/settings-mobile.png`,fullPage:true});
  assert.equal(await page.locator('.yl-dialog').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.locator('#mobile-account-action').evaluate(el=>el===document.activeElement),true);
  await page.locator('#mobile-account-action').click();
  await page.locator('[data-theme-option=dark]').click();
  await page.locator('.yl-settings [type=submit]').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--paper').trim()),'#1D1B17');
  await page.locator('#mobile-account-action').click();
  await page.waitForTimeout(350);
  await page.screenshot({path:`${out}/settings-dark.png`,fullPage:true});
  await page.locator('[data-logout]').click();
  assert.equal(await page.locator('dialog[open]').count(),2);
  await page.waitForTimeout(350);
  await page.screenshot({path:`${out}/logout-confirmation.png`,fullPage:true});
  await page.locator('.yl-confirm-content [data-cancel]').click();
  assert.equal(await page.locator('.yl-settings').count(),1);
  await page.locator('[data-logout]').click();
  await page.locator('[data-confirm]').click();
  await page.locator('.yl-auth h1').waitFor();
  assert.match(await page.locator('.yl-auth h1').innerText(),/暫別/);
  await page.screenshot({path:`${out}/signed-out.png`,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: responsive layouts, image uploads, focus restoration, cancel/save, persistence, theme, reduced motion, nested confirmation and logout.');
} finally { await browser.close(); }
