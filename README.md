# UM Smart Classroom (proof of concept)

A clickable, frontend-only proof of concept of a virtual classroom and campus management platform, prepared by METGABB for Universiti Malaya.

It shows three connected portals in one site:

| Portal | Persona (fictional) | What you can show |
| --- | --- | --- |
| Student | Aina Sofea binti Rahman, BCS Year 2 | Home dashboard with today's classes and the week timetable, join a live hybrid class, live lab, course content by week, recordings with captions inside each course, assignment submission, grades, AI study assistant, announcements |
| Lecturer | Dr. Farid Hakimi bin Zulkifli | Teaching home, my courses (content, class insights, assessments, students, recordings), live class, live assignments, attendance by face recognition or manual marking, announcements, AI teaching assistant |
| Management | Prof. Dr. Lim Mei Ling | University overview, live operations, academic performance by faculty, students and staff, smart rooms and automation, maintenance tickets, reports |

Switch between portals at any time with the Student / Lecturer / Management switch in the top bar.

## Important: frontend only

- There is **no backend, no database and no API**. Everything runs in the browser.
- All names, courses, numbers and charts are **fictional sample data** in `src/data/mock.ts`.
- Actions (submitting work, marking, posting announcements, room controls, tickets) are saved in the browser's local storage so a demo survives a refresh. Use **Reset demo data** in the sidebar to start the story again.
- Camera and screen sharing in the live class use the presenter's own device and never leave the browser.
- CSV and calendar downloads are generated in the browser.
- The AI assistants are scripted and clearly labelled as simulated.

## Smart campus build (week of 26 October 2026)

Built from the meeting with the Deputy Dean and the functional specification (v1.0). Everything stays frontend only: integrations are simulated so the screens behave as if the backend already exists.

### Day 1: Management (part 1)
- **Network incidents** (`/management/network`): live alerts when a Faculty of Engineering managed device reaches a restricted site or app, on campus Wi-Fi, eduroam, lab LAN or another network (via the endpoint agent). A banner appears on every management page. Lifecycle: New, Acknowledged, Investigating, On hold, Resolved, False positive, with owner, notes and history. Also internet usage by hour, category and building, data-source freshness, and restricted policies.
- **Campus setup** (`/management/campus`): campus, building, floor and room tree; room master editor with validation and setup checks; device registry; CSV import with row-by-row validation.
- **Audit log** (`/management/audit`): who changed what and when, with export.

### Review 1 changes (management)
- **Live operations:** recording controls removed. **Observe** opens a simulated CCTV view of the room (3 cameras, pan, tilt, zoom, snapshot, full screen; faces blurred). Online classes show that there is no room camera.
- **Navigation:** Academic performance and Students and staff removed.
- **Network incidents:** no manual reporting. Unauthorised, malicious or unusual network activity (rogue Wi-Fi, credential attacks, malware traffic, unregistered devices, spoofing, data exfiltration, configuration drift) is detected and recorded automatically. The first event arrives about 20 seconds after the management panel opens, then about once a minute. Presenter shortcut: **Shift + N** records the next event immediately.
- **Campus setup:** Building, master room, sub room hierarchy. Devices are paired to sub rooms with a wizard: device name and pairing number, network check (device and room gateway must be on UM-IoT), pairing progress bar, then either troubleshooting (wrong network or wrong pairing number) or successful registration.
- **Smart rooms:** shows every sub room from Campus setup with its paired devices, an interactive room layout (tap a device to control it), room scenes and per-device controls.
- **Maintenance:** "Report an issue" removed. Ticket numbers open a detailed dialog (what happened, impact, signals, next steps, history).
- **Reports:** "Proposed success measures" removed.
- Saved demo data moved to a new storage key, so every browser starts from the new sample data.

### Day 2: Management (part 2)
- **Door schedules** (`/management/doors`): a simulated campus clock (play, pause, fast-forward) drives door schedules. Teaching rooms open at 08:00 and lock at 17:00 (editable), labs 08:30 to 18:00, auditoriums 07:30 to 22:00. At each boundary the request goes to the controllers and the state shows only once confirmed; offline controllers show as unknown, never as locked. Manual overrides with reason and expiry, holiday exceptions, schedule per door and an event log.
- **Automation** (`/management/automation`): inactivity rules by room type (after 5, 10, 15 or 30 minutes empty) with the devices each rule switches off. Door, camera, sensor, microphone, network and safety equipment is never switched off. A live simulation shows a room emptying, the countdown, and the automatic switch-off, with a history log.
- **Voice commands**: microphone button in the management top bar and in each Smart room. Works by voice in Chrome and Edge (English or Bahasa Melayu) or by typing. Only approved commands run, the room must be clear, shutting down a room asks for confirmation, and every command is logged.
- Demo tip: on Door schedules click **Watch the 17:00 lock**. On Automation pick a room, click **Everyone leaves** at 60x speed.

### Review 2 changes (Smart rooms)
- **Smart rooms simplified:** the room layout and scenes are replaced by one card per device with a clear **On / Off** switch. Air-con, fans, displays, cameras and microphones are on or off only (no temperature, speed or input settings). Room-wide buttons: **All on**, **All off** (asks first). Lights can still be dimmed by voice, as agreed in the meeting.
- **Door:** **Lock / Unlock** only, plus a **door timer** per room (for example DK1 unlocks at 08:00 and locks at 18:00, Monday to Friday). The timer also appears on Door schedules and runs in its simulation ("Watch the 18:00 lock").

### Day 3: Management (part 3)
- **Attendance** (`/management/attendance`): every room with its live headcount now and capacity alerts at 80% (busy) and 90% (near capacity). Select a room, then pick any day in the last 60 days from the calendar or date picker. Today is live: check-ins up to the demo clock, people still in the room, peak so far. Past days show the sessions held, everyone who attended (name, matric or staff ID, role, programme, faculty, time in and out, how they checked in, on time or late), filters, CSV export, and a person record with their last 60 days in that room. Opening a person record is written to the audit log.
- Sample data covers holidays (Merdeka Day, Malaysia Day), the semester break, orientation week, hall events (career fair, Innovation Day) and Makmal 1 under maintenance.
- **Face sign-up** (`/management/faces`): the face database for this proof of concept holds one demo participant, Pranav Kuri. Sign-up wizard: consent, photo upload or camera, an on-device check (face found, only one face, clear and large enough), then a face template is saved. **Test recognition** runs the 15-second scan used for live-session attendance and shows the match and its confidence (75% or more needed).
- Face recognition is real and runs in the browser with the open-source face-api library (models in `public/models`, about 7 MB, loaded only on this page). **Photos and face templates are stored in that browser only**, never in this repository or on the website. Sign people up on the demo laptop before presenting. Reset demo data does not remove them; use Remove on the page.
- The camera needs a secure address: the GitHub Pages site (https) or `localhost`.

### Review 3 changes (management)
- **Live operations:** every class has an **Observe** button. Online classes open a view-only class stream.
- **Attendance:** the people table shows person, programme, session and time in room (the "Checked in by" and "Status" columns are removed; the CSV export still includes them).
- **Face sign-up:** a note under the face database says the option is for demo purposes only, and the production workflow will follow the Universiti PIC's feedback.
- **Door schedules:** the fire alarm test is removed, the doors table no longer has the "Now" column (the counts at the top still show the state), and **Add exception** has a date picker for a single day or a date range.

### Lecturer changes (before Day 4)
- **Gradebook** and **Teaching timetable** are removed from the lecturer portal (the university uses another system for these).
- **Class insights** now sit inside each course (My courses → course → Insights), not in the nav.
- Students see the **week timetable on Home**, and **recordings inside each course** (My courses → course → Recordings). Old links redirect.
- **Rooms & class access** (lecturer) and **Today's classes** (management) share one class journey: Faculty schedule → Room checks → Teaching → Finish and room handover → Completed. Operations prepare the room; the lecturer checks readiness, starts and finishes teaching; operations hand the room over (keep it on for the next class, or check it's empty and switch it off).
- **Lecturer ↔ operations bridge:** room controls on the class page. If a device doesn't respond (demo: the DK2 air-con), or a voice command in the live class hits it, a help request reaches operations automatically with the room, class and device. Lecturers can also use "Ask operations for help". Requests show first in Maintenance; operations assign, send updates and must write what was fixed; the lecturer confirms "Working now" or "Still not working" (reopens). Both sides get notifications and a pop-up, even across tabs.
- **Management menu grouped by job:** Overview; Teaching & attendance; Rooms & door access; Support; Communication & review; Settings & setup.
- **Overview shows today only:** live sessions, rooms operational, average attendance, one "Needs attention" list (lecturer requests first, high-priority tickets, the newest network alert with Review / Dismiss) and Live now. Trends moved to **Reports → Dashboard**, next to **Report library**.
- **Attendance** has two options per student: **Present** or **Absent** (no "Late").
  - **Face recognition:** **Start face scan** runs a 15-second scan of the room camera; recognised students are marked present automatically. **Scan with this device** uses this device's camera and the Face sign-up database (Pranav Kuri, the demo participant, appears in today's class list).
  - **Marked by the lecturer:** anyone the camera misses can be marked present, one by one or by selecting several. A banner compares the people counter with the number marked present, for example "85 in the room, 68 marked present: 17 not recognised".
  - Past sessions show who was recognised and who was marked by the lecturer. Export CSV includes how and when each student was marked.

### Day 4: Lecturer live class
- **Attendance inside the live class** (lecturer, WIA2004 Lecture 14): a top-bar chip shows how many are present and pulses "Take attendance" until a face scan runs. The **Attendance** panel shows present, by face, by you and the people-counter count, with **Start face scan** (room camera, 15 seconds), **This device** (laptop camera, recognises Pranav after Face sign-up) and a quick **Mark present** list for anyone the camera missed. It shares the same records as the Attendance page.
- **Room control in the live class:** a **Room** panel with On/Off for the DK2 devices and Lock/Unlock for the door, plus **Room voice** in the bottom bar for voice commands (for example "dim the lights to 30%", "switch off the fan", "tutup lampu").
- The end-of-class summary shows how many were marked present by face recognition and by the lecturer, and warns if anyone counted in the hall is still not marked.

### Review 4 changes (live class)
- In production the live class runs on Zoom or Microsoft Teams, so the right side of the live class now shows **People only** (who is attending, raised hands, mute everyone, breakout rooms). Chat, Q&A, polls and the in-class attendance and room panels are removed.
- The top-right "Take attendance" chip is replaced by a **Live assignment** button for the lecturer. It shows the steps of a live assignment; the full flow comes in the live assignment update.
- Attendance is still taken on the lecturer's **Attendance** page (face scan plus manual marking), and **Room voice** stays in the bottom bar.

### Live assignment (lecturer)
- **Start:** in the live class, the **Live assignment** button (or **Live assignments**, New live assignment, in the lecturer menu). Choose a lab (Lab 7 Banker's algorithm, Lab 8 CPU scheduling, Lab 9 semaphores) or **upload your own** file; check and edit the steps, marks and time (30 to 90 minutes).
- **Set up labs:** one isolated lab per student **marked present** in Attendance (take attendance first). A grid shows each lab starting; one retries automatically.
- **Monitor live** (opens in a new tab so the class keeps running): time left, labs running, average progress, finished, need help (no progress for 6+ minutes), reconnecting; progress by step; every student's current step; **View lab** shows their checklist and terminal. **Add 10 minutes** if needed.
- **End:** **End assignment** (or time runs out) submits every lab automatically and shuts it down. The live class button changes to "to mark".
- **Review and mark:** suggested marks (full marks per completed step, half for a step started), edit any mark with feedback, **Use suggested marks**, **Release marks**, Export CSV.
- **Demo speed:** Fast (20x) makes a 45-minute lab take about 2 minutes; switch to Real time at any point. Tabs stay in sync, so ending in the monitor tab updates the live class tab.

### Live lab (student)
- When a live assignment starts, the student sees **Open your lab** on their home page, in the live class top bar and as **Live lab** in the menu.
- **Lab screen:** steps and instructions on the left; on the right, progress (steps done, marks so far, time left) and a terminal. The current step has a **Run** button (or **Enter** in the terminal) that runs the command, shows the output and ticks the step. **Ask for help** flags the student on the lecturer's monitor.
- Every step shows on the lecturer's live monitor straight away (open the student and lecturer in two tabs of the same browser). The demo participant (Pranav) and the student persona (Aina) each have a real lab when marked present; pick one with "Demo: lab of".
- **Late arrivals:** a student marked present after the assignment started (by the face scan or by the lecturer) gets a lab straight away, and appears on the monitor.
- The lab screen shows whose lab it is at the top. If a student has no lab yet, it tells them to ask the lecturer to mark them present.
- When the lecturer ends the assignment, or time runs out, the lab locks with "Submitted automatically". After **Release marks**, the student sees their mark and feedback on the lab and home page.

## Suggested demo path (about 10 minutes)

1. Open the landing page and explain the three roles.
2. **Student**: home, then **Join class**. Show captions (switch EN/BM), raise hand, reactions and the People list.
3. **Student**: My courses, WIA2004, week 7 content. Assignments, open Assignment 2, attach a file, submit.
4. **Student**: AI study assistant, ask for flashcards.
5. **Lecturer**: Attendance, start the face scan and mark the students it missed. Then open the live class: Room voice to dim the lights, whiteboard, recording, the Live assignment button, end class.
6. **Lecturer**: Attendance, start the face scan, then mark the students the camera missed. AI teaching assistant (generate a quiz).
7. **Management**: overview, live operations, academic performance, smart rooms (turn equipment on and off), maintenance (report and resolve a ticket), reports (generate and download).

## Run locally

Requires Node.js 20 or newer (22 recommended, see `.nvmrc`).

```bash
npm install
npm run dev       # http://localhost:5173
```

Production build:

```bash
npm run build     # output in dist/
npm run preview   # serve the built site locally
```

## Deploying

### GitHub Pages (current)

Deployment is automatic. `.github/workflows/deploy-pages.yml` builds the site and publishes it on every push to `main`.

- One-time setup: repo **Settings > Pages > Build and deployment > Source: GitHub Actions**.
- Site address: `https://<owner>.github.io/<repo-name>/`, for example `https://mett-infra.github.io/UM-Smart-Classroom-POC/`.
- The workflow builds with `--base=/<repo-name>/` so all files load from the sub-folder, and copies `index.html` to `404.html` so deep links such as `/student/courses` work after a refresh.
- Watch progress in the **Actions** tab. A green tick means the site is live.

### Any other static host (Cloudflare Pages, Netlify)

- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `NODE_VERSION=22`

These hosts serve `index.html` for unknown paths, so no extra config is needed.

`public/robots.txt` and a `noindex` meta tag keep the demo out of search engines.

## Project structure

```
src/
  App.tsx                 routes for all three portals
  main.tsx                app entry
  components/             shell (sidebar, top bar, role switch), UI kit, chart styles
  data/                   types and all sample data (mock.ts)
  store/DemoStore.tsx     in-browser demo state, toasts, activity log
  pages/
    Landing.tsx           role picker
    shared/               live classroom, timetable, announcements
    student/              student portal
    lecturer/             lecturer portal
    management/           management portal
  styles/                 design tokens, base, components and page styles
```

## Tech

React 19, TypeScript, Vite, React Router, Recharts, Lucide icons, Plus Jakarta Sans (bundled locally, no external font requests).

## Not part of this POC

Real sign-in, integration with SPeCTRUM, the student information system, conferencing platforms, room controllers or AI services. These would be scoped during discovery.
