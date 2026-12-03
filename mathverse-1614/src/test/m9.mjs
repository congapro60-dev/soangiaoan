import { startBroker, startServer, launch, client, enterStudent, enterTeacher, waitFor, check, summary, sleep } from './harness.mjs';
const s=await startServer('out.html',8797),k=startBroker(9151),b=await launch(),q='?mqtt='+encodeURIComponent(k.url);
const gv=await client(b,s.url,{query:q});await enterTeacher(gv,'M93');await waitFor(gv,()=>SYNC.ready);await gv.ev(()=>{document.getElementById('btn-teacher-timer-reset').click();state.timerSeconds=1970;syncPublishCtrl()});
const a=await client(b,s.url,{query:q});await enterStudent(a,'An','M93');
const c=await client(b,s.url,{query:q+'&route=tangtoc&room=M93'});await c.ev(()=>{document.documentElement.requestFullscreen=undefined;document.getElementById('input-student-name').value='B';document.getElementById('btn-enter-accel').click()});await waitFor(c,()=>routesOpen()&&!!document.querySelector('#accel-body .lz-box'),9000);await waitFor(a,()=>routesOpen(),9000);await a.ev(()=>openStationModal(2));
for(const [w,h] of [[320,568],[360,800],[390,844],[412,915],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]]){
 const bad=[];for(const [n,x,root] of [['Khám phá',a,'#modal-body'],['Tăng tốc',c,'#accel-body']]){await x.page.setViewport({width:w,height:h});await sleep(500);
 for(const id of ['T2.1','T2.3a','T3A.5']){const r=await x.ev((root,id)=>{const box=document.querySelector(root);runChapter(box,'zz',[ITEM_BY_ID[id]].filter(Boolean),()=>{},'');const o=[];box.querySelectorAll('.lz-box *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.right>innerWidth+2||r.left<-2))o.push(e.className||e.tagName)});const bs=[...box.querySelectorAll('.lz-btns button:not([hidden])')];const z=bs.at(-1);if(z){z.scrollIntoView({block:'center'});const r=z.getBoundingClientRect();const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!z.contains(h))o.push('nút bị che bởi '+(h&&(h.id||h.className)))}return o.slice(0,2)},root,id);if(r.length)bad.push(n+' '+id+': '+r);}
 if(w===320||w===844)await x.page.screenshot({path:`shots/q_${w}_${n==='Khám phá'?1:2}.jpg`,type:'jpeg'});}
 check(`Màn ${w}×${h}`,!bad.length,bad.join(' | '));}
// 26 máy thật trong 1 phòng: 2 máy trên + 24 máy MQTT giả gửi tiến độ
const t=Date.now();for(let i=0;i<24;i++)k.inject('mv1614/M93/prog/h'+i,{cid:'h'+i,name:'HS '+i,done:[1],cur:2,tier:'core',msc:{},ext:0,pts:0,sig:'green',route:'explore',ts:t});
const r=await waitFor(gv,()=>Object.keys(state.peers).length>=26,12000);check('Phòng GV nhận đủ 26 HS (2 máy thật, 24 máy giả lập)',r.ok,await gv.ev(()=>JSON.stringify([Object.values(state.peers).map(p=>p.name)])) + await a.ev(()=>JSON.stringify([state.mode,SYNC.clientId,SYNC.connected,state.syncRole]))+await c.ev(()=>JSON.stringify([state.mode,SYNC.clientId,SYNC.connected,state.syncRole])));
// mất mạng rồi nối lại
await a.ev(()=>{SYNC.links.forEach(l=>l.ws&&l.ws.close())});await sleep(500);const r2=await waitFor(a,()=>SYNC.connected,15000);check('HS mất mạng tự nối lại, bài còn',r2.ok,r2.ms+'ms');
await b.close();await s.stop();await k.stop();summary();process.exit();
