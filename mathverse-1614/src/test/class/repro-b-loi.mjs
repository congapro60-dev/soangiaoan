import { createWorker } from '../../../server/worker.mjs';
let t=1000; const w=createWorker({now:()=>t}); const U='http://x';
const call=async(m,p,b,tok)=>{const r=await w.fetch(new Request(U+p,{method:m,headers:{'content-type':'application/json',...(tok?{authorization:'Bearer '+tok}:{})},body:b?JSON.stringify(b):undefined}));return [r.status,await r.json().catch(()=>null)];};
await call('POST','/rooms',{id:'R1',teacherCode:'GV-123',studentCode:'HS-9'});
const gv=(await call('POST','/rooms/R1/join',{role:'teacher',code:'GV-123'}))[1].token;
const an=(await call('POST','/rooms/R1/join',{role:'student',code:'HS-9',sid:'an'}))[1].token;
const binh=(await call('POST','/rooms/R1/join',{role:'student',code:'HS-9',sid:'binh'}))[1].token;
// 1) GV đọc khi hai lô tới cùng mili giây
await call('POST','/rooms/R1/events',{events:[{id:'a1',sid:'an'}]},an);
let [,s]=await call('GET','/rooms/R1/state?cursor=0',null,gv); const c=s.cursor;
await call('POST','/rooms/R1/events',{events:[{id:'b1',sid:'binh'}]},binh);
[,s]=await call('GET','/rooms/R1/state?cursor='+c,null,gv);
console.log('1. lô thứ hai cùng mili giây, GV nhận:', s.events.map(e=>e.id), '(đúng phải có b1)');
// 2) HS tự khai seq
await call('POST','/rooms/R1/events',{events:[{id:'b2',sid:'binh',seq:5}]},binh); t+=5000;
[,s]=await call('GET','/rooms/R1/state?cursor='+c,null,gv); console.log('2. sự kiện tự khai seq nhỏ, GV nhận:', s.events.map(e=>e.id));
// 3) mạo danh: có mã HS, khai sid của bạn
const gia=(await call('POST','/rooms/R1/join',{role:'student',code:'HS-9',sid:'an'}))[1].token;
[,s]=await call('GET','/rooms/R1/state?cursor=0',null,gia); console.log('3. vào bằng sid của An, đọc được:', s.events.map(e=>e.id));
const w2=createWorker({storage:w.storage,now:()=>t}); const r=await w2.fetch(new Request(U+'/rooms/R1/state?cursor=0',{headers:{authorization:'Bearer '+gv}}));
console.log('4. máy chủ khởi động lại / bản khác, vé GV cũ:', r.status);
