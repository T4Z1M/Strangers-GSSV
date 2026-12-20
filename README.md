# Govt Shah Sultan College's Strangers

Anonymous one-to-one chat for students of Govt Shah Sultan College, Bogura.
Node.js 18+ only. No npm packages, no database, nothing saved to disk.

## Run it
    node server.js
Open http://localhost:3000 (change the port with PORT=8080).

## Keep it to GSSC students
Set a college code and share it only inside the college (class groups, notice board):
    GSSC_CODE=bogura2026 node server.js
Change the code now and then. Without it, anyone with the link can join.

## Put it online
Any host that runs Node works: Render, Railway, Fly.io, or a VPS.
Start command: `node server.js`. Add GSSC_CODE as an environment variable.
Behind nginx, turn off buffering for /events (the server already sends X-Accel-Buffering: no) and use HTTPS.

## How it works
- public/: the pages students see (index.html, style.css, app.js)
- server.js: pairs people, passes messages, blocks spam
- Messages go through server memory and are never stored or logged.
- 12 messages per 10 seconds per person; 500 characters per message.
- "Not strangers anymore" needs 10 messages and both people to agree.
- Report: 3 different people reporting the same address blocks it for 30 minutes.
  On a shared college Wi-Fi many students share one address, so tune this in server.js if it blocks too many.

## Before launch
Agree house rules with a teacher or the college, and decide who handles complaints.
Anonymous chat attracts abuse, so keep the Report button and check on it often.
