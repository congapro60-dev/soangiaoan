import { startServer, launch, client, enterTV, check, summary, sleep } from './harness.mjs';
import fs from 'node:fs';
const s=await startServer('out.html',8799),b=await launch();const tv=await client(b,s.url,{query:'?mqtt=ws://127.0.0.1:1',width:1366,height:768});await enterTV(tv,'ED1');await sleep(1500);
const n=await tv.ev(()=>LESSON.SLIDES.length),bad=[];
for(const f of fs.readdirSync('shots').filter(f=>/^d_/.test(f)))fs.unlinkSync('shots/'+f);
for(let i=0;i<n;i++){await tv.ev(i=>{state.tvFullscreen=true;deckSet(i,9)},i);await sleep(480);const r=await tv.ev(()=>{const a=document.getElementById('tv-deck-area');return a.scrollHeight>a.clientHeight+2||a.scrollWidth>a.clientWidth+2||[...document.querySelectorAll('#tv-deck-fit div,#tv-deck-fit span')].some(d=>d.clientWidth&&d.scrollWidth>d.clientWidth+2)});if(r)bad.push(i+1);await tv.page.screenshot({path:`shots/d_${String(i+1).padStart(2,'0')}.jpg`,type:'jpeg',quality:60});}
check('Slide vừa khung',!bad.length,bad.join());
await tv.ev(()=>deckSet(1,0));await sleep(500);await tv.page.click('#btn-deck-edit');await sleep(600);
const h=await tv.page.$('[data-li="2"]');await h.click();await tv.page.keyboard.press('End');await tv.page.keyboard.type(' ABC');await tv.page.keyboard.press('Enter');await tv.page.keyboard.type('DÒNG MỚI PageDown x');await tv.page.keyboard.press('ArrowLeft');await sleep(300);
await tv.page.screenshot({path:'shots/e_1.jpg',type:'jpeg'});check('Gõ mũi tên không làm đổi slide',await tv.ev(()=>state.tvDeckIdx===1));
await tv.page.click('#btn-deck-gap\\+');await sleep(500);await tv.page.click('#btn-deck-edit');await sleep(600);
check('Sửa xong, chưa bấm vẫn giấu dòng',await tv.ev(()=>getComputedStyle(document.querySelector('[data-li="2"]').parentNode).visibility==='hidden'));
await tv.ev(()=>deckNext());await sleep(500);await tv.ev(()=>deckNext());await sleep(500);await tv.page.screenshot({path:'shots/e_2.jpg',type:'jpeg'});
check('Chữ sửa hiện đúng bước, giữ xuống dòng',await tv.ev(()=>/ABC<br>DÒNG MỚI/.test(document.querySelector('[data-li="2"]').innerHTML)),await tv.ev(()=>document.querySelector('[data-li="2"]').innerHTML));
check('Chữ số mũ còn',await tv.ev(()=>!!document.querySelector('[data-li="0"] sup')));
await tv.page.reload({waitUntil:'load'});await tv.page.waitForFunction(()=>!!world.scene);await enterTV(tv,'ED1');await sleep(1000);await tv.ev(()=>deckSet(1,9));await sleep(600);check('Tải lại vẫn còn chữ đã sửa',await tv.ev(()=>document.querySelector('[data-li="2"]').textContent.includes('ABC')));
await tv.ev(()=>{deckEdits.C03.lines[2]='a<img src=x onerror=window.X=1><script>1</'+'script>';renderTVMode()});await sleep(300);check('Chữ lạ không chạy được mã',await tv.ev(()=>!window.X&&!document.querySelector('#tv-deck-fit img')));
await tv.page.click('#btn-deck-edit');await sleep(400);await tv.page.click('#btn-deck-restore');await sleep(600);check('Bỏ sửa về chữ gốc',await tv.ev(()=>!deckEdits.C03));await b.close();await s.stop();summary();process.exit();
