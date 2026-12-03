import { startBroker, startServer, launch, client, enterStudent, enterTeacher, waitFor, sleep } from './harness.mjs';
const s=await startServer('out.html',8811),k=startBroker(9161),b=await launch(),q='?mqtt='+encodeURIComponent(k.url);
const gv=await client(b,s.url,{query:q});await enterTeacher(gv,'CLK');await waitFor(gv,()=>SYNC.ready);
// A: đúng phút 7, HS mới vào
await gv.ev(()=>{document.getElementById('btn-teacher-timer-reset').click();state.timerSeconds=1980;syncPublishCtrl()});
const a=await client(b,s.url,{query:q});await enterStudent(a,'An','CLK');await waitFor(a,()=>routesOpen()&&SYNC.lastCtrlAt,9000);await sleep(800);
console.log('A vào lúc phút 7:',await a.ev(()=>[document.getElementById('hud-timer').textContent,routesOpen(),JSON.stringify(state.completedStations),JSON.stringify(MAIN_QUESTS.find(q=>!q.check())?.stationId)]));
// B: khởi động trễ, phút 10
await gv.ev(()=>{state.timerSeconds=1800;syncPublishCtrl()});await sleep(1500);const p0=await a.ev(()=>document.getElementById("hud-timer").textContent);console.log("trước khi bấm:",p0);await a.ev(()=>evSet("POS","ind"));await gv.ev(()=>openRoutesNow());await sleep(1500);console.log("sau khi bấm, HS thấy:",await a.ev(()=>[document.getElementById("hud-timer").textContent,state.lz.ev.POS]),"TV/GV:",await gv.ev(()=>document.getElementById("teacher-timer").textContent));
console.log('B mở lúc phút 10, HS còn (giây tới phút 32):',await a.ev(()=>state.timerSeconds-480));
// C: quên Bắt đầu, chỉ bấm Mở ba lộ trình
const g2=await client(b,s.url,{query:q});await enterTeacher(g2,'CL2');await waitFor(g2,()=>SYNC.ready);await g2.ev(()=>openRoutesNow());const c=await client(b,s.url,{query:q});await enterStudent(c,'Chi','CL2');await sleep(4000);
console.log('C quên Bắt đầu:',await c.ev(()=>[routesOpen(),state.timerRunning,state.timerSeconds,state.sid||'']));
await b.close();await s.stop();await k.stop();process.exit();
