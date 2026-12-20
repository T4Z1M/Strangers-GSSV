const $ = s => document.querySelector(s);
const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
let state = 'home', n = 0, kinMe = false, kinThem = false, ended = false, lastTyp = 0, typT, repT;

const post = (a, d = {}) => fetch('/api/' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...d }) }).catch(() => {});
const show = v => { state = v; ['home', 'wait', 'chat'].forEach(x => $('#' + x).hidden = x !== v); };
const online = k => $('#online').textContent = k ? `এখন অনলাইনে ${k} জন (${k} online)` : '';
const warn = t => { $('#warn').textContent = t || ''; $('#warn').hidden = !t; };
function add(cls, text) { const d = document.createElement('div'); d.className = cls; d.textContent = text; $('#msgs').append(d); d.scrollIntoView({ block: 'end' }); }
function home(msg) { show('home'); warn(msg); }
function end(text) { ended = true; add('sys', text); $('#txt').disabled = $('#send').disabled = true; $('#kin').hidden = true; $('#typ').textContent = 'অফলাইন'; }
function counted() { n++; if (n >= 10 && !kinMe && !ended) $('#kin').hidden = false; }
function kinCheck() {
  if (kinMe && kinThem) { $('#kin').hidden = true; add('sys', 'আপনারা আর অচেনা নন! Share a nickname or handle if you want to stay in touch.'); }
  else if (kinMe) { $('#kin').disabled = true; add('sys', 'অপর পক্ষের উত্তরের অপেক্ষায়… Waiting for them to agree.'); }
}

const es = new EventSource('/events?id=' + id);
const on = (e, f) => es.addEventListener(e, ev => f(JSON.parse(ev.data || '{}')));
on('hello', d => {
  $('#codeRow').hidden = !d.needCode; online(d.online);
  if (state !== 'home') home('সংযোগ ছিঁড়ে গিয়েছিল। Connection was lost, start again.');
});
on('online', d => online(d.n));
on('matched', () => {
  $('#msgs').textContent = ''; n = 0; kinMe = kinThem = ended = false;
  $('#kin').hidden = true; $('#kin').disabled = false;
  $('#txt').disabled = $('#send').disabled = false; $('#typ').textContent = 'অনলাইন';
  $('#report').textContent = 'Report'; show('chat');
  add('sys', 'একজন অচেনা কারো সাথে যুক্ত হয়েছ। Say hi!'); $('#txt').focus();
});
on('msg', d => { if (state === 'chat') { add('m them', d.text); counted(); $('#typ').textContent = 'অনলাইন'; } });
on('typ', () => { $('#typ').textContent = 'লিখছে…'; clearTimeout(typT); typT = setTimeout(() => $('#typ').textContent = 'অনলাইন', 2500); });
on('kin', d => { if (d.both) { kinThem = kinMe = true; kinCheck(); } else { kinThem = true; add('sys', 'অপরজন বন্ধু হতে চায়। Tap the button below to agree.'); $('#kin').hidden = false; } });
on('left', () => { if (state === 'chat' && !ended) end('অপরজন চলে গেছে। They left. Tap Next to meet someone new.'); });
on('banned', () => home('অনেকগুলো রিপোর্টের কারণে ৩০ মিনিট চ্যাট বন্ধ। Chat is paused for 30 minutes after several reports.'));
on('reported', () => home('রিপোর্ট করা হয়েছে, ধন্যবাদ। Reported. Thank you.'));
on('error', d => {
  if (d.code === 'bad_code') home('কলেজ কোড ঠিক নয়। That college code is wrong.');
  if (d.code === 'slow') add('sys', 'একটু ধীরে পাঠাও। Slow down a little.');
});

const start = () => { warn(''); show('wait'); post('seek', { code: $('#code').value }); };
$('#ok').onchange = e => $('#go').disabled = !e.target.checked;
$('#go').onclick = start;
$('#cancel').onclick = () => { post('cancel'); show('home'); };
$('#exit').onclick = () => { post('leave'); show('home'); };
$('#next').onclick = () => { post('leave'); start(); };
$('#report').onclick = e => {
  const b = e.target;
  if (b.dataset.sure) { clearTimeout(repT); delete b.dataset.sure; return post('report'); }
  b.dataset.sure = 1; b.textContent = 'নিশ্চিত? আবার চাপো';
  repT = setTimeout(() => { delete b.dataset.sure; b.textContent = 'Report'; }, 3000);
};
$('#kin').onclick = () => { kinMe = true; post('kin'); kinCheck(); };
$('#txt').oninput = () => { const t = Date.now(); if (t - lastTyp > 2000) { lastTyp = t; post('typ'); } };
$('#f').onsubmit = e => {
  e.preventDefault();
  const v = $('#txt').value.trim(); if (!v || ended) return;
  $('#txt').value = ''; add('m me', v); counted(); post('msg', { text: v });
};
