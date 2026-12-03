import { launch, client, enterStudent, enterTeacher, enterTV, waitFor, check, summary } from './harness.mjs';
const U='https://congapro60-dev.github.io/soangiaoan/mathverse-1614/',b=await launch(),R='T'+Math.random().toString(36).slice(2,7).toUpperCase();
const gv=await client(b,U,{width:400,height:800});await enterTeacher(gv,R);check('GV nối',(await waitFor(gv,()=>SYNC.ready,20000)).ok);
const tv=await client(b,U,{width:1366,height:768});await enterTV(tv,R);await waitFor(tv,()=>SYNC.ready,20000);
const a=await client(b,U,{});await enterStudent(a,'Thu',R);await waitFor(a,()=>SYNC.connected,20000);
await gv.ev(()=>document.getElementById('btn-teacher-timer-reset').click());check('HS chạy đồng hồ',(await waitFor(a,()=>state.timerRunning,10000)).ok);
await gv.ev(()=>deckNext());check('Điện thoại bấm: TV hiện thêm dòng',(await waitFor(tv,()=>state.tvDeckIdx===0&&state.tvDeckStep===1,10000)).ok);
await gv.ev(()=>{state.timerSeconds=481;syncPublishCtrl()});check('Phút 32 HS dừng',(await waitFor(a,()=>state.late,12000)).ok);
await gv.ev(()=>convergeNow());check('Hội tụ',(await waitFor(a,()=>state.converged,10000)).ok);check('Không lỗi JS',![gv,tv,a].some(c=>c.errors.filter(e=>!/WebSocket|ERR_|404|wikimedia/.test(e)).length));await b.close();summary();process.exit();
