import { startServer, startBroker, launch, client, enterStudent, enterTeacher, enterTV, waitFor, check, summary, sleep } from './harness.mjs';
const s=await startServer('out.html',8795),k=startBroker(9141),b=await launch(),q='?mqtt='+encodeURIComponent(k.url);
const gv=await client(b,s.url,{query:q});await enterTeacher(gv,'RL');await waitFor(gv,()=>SYNC.ready);const tv=await client(b,s.url,{query:q,width:1366,height:768});await enterTV(tv,'RL');await waitFor(tv,()=>SYNC.ready);const a=await client(b,s.url,{query:q});await enterStudent(a,'An','RL');await sleep(2500);
await gv.ev(()=>{document.getElementById('btn-teacher-timer-reset').click();state.timerSeconds=1500;deckSet(15,0)});await sleep(800);
for(let i=0;i<4;i++){await tv.page.keyboard.press('PageDown');await sleep(400);}check('PageDown trên TV, GV và HS theo',(await waitFor(gv,()=>state.tvDeckIdx===16)).ok);
const re=async(c,f)=>{await c.page.reload({waitUntil:'load'});await c.page.waitForFunction(()=>!!world.scene);await f(c,'RL');await waitFor(c,()=>SYNC.ready)};
await re(gv,enterTeacher);check('GV tải lại: giữ slide và đồng hồ',await gv.ev(()=>state.tvDeckIdx===16&&state.timerRunning&&state.timerSeconds<1502&&state.timerSeconds>1440));
check('HS không bị kéo về đầu',await a.ev(()=>state.tvDeckIdx===16));
await gv.ev(()=>{state.timerSeconds=470;convergeNow()});await waitFor(a,()=>state.converged);await re(tv,enterTV);check('TV tải lại khi đã hội tụ: vẫn E01',await tv.ev(()=>state.converged&&LESSON.SLIDES[state.tvDeckIdx].id==='E01'));await sleep(1500);check('HS vẫn hội tụ',await a.ev(()=>state.converged));
const l=await client(b,s.url,{query:q});await enterStudent(l,'Trễ','RL');check('HS vào trễ: hội tụ, đúng giờ',(await waitFor(l,()=>state.converged&&state.timerSeconds<480,12000)).ok);
// Phương án A còn sống: Lab, chat, câu bẫy, Kéo co
const g2=await client(b,s.url,{query:q});await enterTeacher(g2,'PA');await waitFor(g2,()=>SYNC.ready);await g2.ev(()=>setClassPlanMode('A'));const t2=await client(b,s.url,{query:q,width:1366,height:768});await enterTV(t2,'PA');const x=await client(b,s.url,{query:q}),y=await client(b,s.url,{query:q});await enterStudent(x,'X','PA');await enterStudent(y,'Y','PA');await sleep(2500);
await x.ev(()=>{state.completedStations[2]=true;updateHUD();openLabModal();document.getElementById('btn-create-lab').click()});await sleep(1500);await y.ev(()=>{state.completedStations[2]=true;updateHUD();openLabModal()});await sleep(400);await y.ev(()=>document.querySelector('[data-join-lab]')?.click());
check('A: hai HS thật cùng Lab',(await waitFor(x,()=>state.myLab&&state.myLab.members.length===2)).ok);await x.ev(()=>{document.getElementById('chat-input').value='chào';document.getElementById('btn-send-chat').click()});check('A: chat tới bạn',(await waitFor(y,()=>state.chatLog.some(m=>m.text==='chào'))).ok);
await g2.ev(()=>document.getElementById('btn-teacher-tug-toggle').click());check('A: Kéo co mở ở HS và TV',(await waitFor(y,()=>state.tugActive)).ok&&(await waitFor(t2,()=>state.tugActive)).ok);
check('A: Trạm 2 cũ vẫn mở',await x.ev(()=>{document.getElementById('lab-modal').classList.add('hidden');openStationModal(2);return !!document.getElementById('s2-exp-slider')}));
await b.close();await s.stop();await k.stop();summary();
