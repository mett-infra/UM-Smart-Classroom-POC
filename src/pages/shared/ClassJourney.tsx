import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, DoorClosed, GraduationCap, LifeBuoy, Power, Radio, Wrench } from 'lucide-react'
import { Badge, Empty, Metric, Modal, PageHead, Panel, Seg, Tabs } from '../../components/ui'
import type { Ticket } from '../../data/types'
import { lecturerName as courseLecturer } from '../../data/mock'
import type { Device } from '../../data/smartcampus'
import { useDemo, type ClassRun } from '../../store/DemoStore'
import { checksOf, isPrepared, lecturerName, STEPS, stepOf, todayClasses, useClassJourney, type Step, type TodayClass } from '../../lib/classJourney'
import { deviceLabel, HELP_CATEGORIES, isOpen, lecturerTickets, roomLabel, useRoomHelp } from '../../lib/roomHelp'
import { isSwitch, sceneStates, stateOf } from '../management/roomControl'
import { iconFor } from '../management/Rooms'
import '../../styles/smartcampus.css'
import '../../styles/lecturer.css'
import '../../styles/classjourney.css'

/*
  Rooms and class access (lecturer) and Today's classes (operations): the same class journey seen from both sides.
  The lecturer checks the room, teaches, controls the room and asks for help. Operations prepare the room,
  answer requests and hand the room over after class. Everything either side does shows up for the other.
*/

type Role = 'lecturer' | 'management'

export default function ClassJourney({ role }: { role: Role }) {
  const { classId } = useParams()
  return classId ? <ClassPage role={role} id={classId} /> : <ClassList role={role} />
}

const base = (role: Role) => (role === 'lecturer' ? '/lecturer/classes' : '/management/classes')
const modeText = (c: TodayClass) => (c.space ? `${c.session.mode === 'In person' ? 'Physical' : 'Hybrid'} · ${roomLabel(c.space)}` : 'Online only · No classroom')

function useToday(role: Role) {
  const { state } = useDemo()
  return useMemo(() => todayClasses(state.spaces, role), [state.spaces, role])
}

/** Short status for a class, used in lists and the page header. */
function statusOf(c: TodayClass, step: Step, ready: boolean, run?: ClassRun): { text: string; tone: 'green' | 'amber' | 'blue' | 'live' | '' } {
  if (step === 'completed') return { text: run?.handover?.kind === 'shutdown' ? 'Completed · Room switched off' : 'Completed', tone: '' }
  if (step === 'handover') return { text: 'Teaching ended · Handover', tone: 'blue' }
  if (step === 'teaching') return { text: 'Teaching in progress', tone: 'live' }
  if (!c.space) return { text: 'Online class · No room needed', tone: 'blue' }
  return ready ? { text: 'Ready to teach', tone: 'green' } : { text: 'Preparation needed', tone: 'amber' }
}

// ---------------------------------------------------------------- list

function ClassList({ role }: { role: Role }) {
  const { state } = useDemo()
  const today = useToday(role)
  const [params, setParams] = useSearchParams()
  const tab = role === 'lecturer' && params.get('tab') === 'requests' ? 'requests' : 'classes'
  const mine = lecturerTickets(state.tickets)
  const openMine = mine.filter((t) => isOpen(t) || (t.status === 'Resolved' && !t.confirmed)).length
  const rows = today.map((c) => {
    const run = state.classRuns[c.session.id]
    const checks = checksOf(c, state.devices, state.tickets, state.doorOverrides, run)
    const step = stepOf(c, run)
    return { c, run, step, checks, ready: checks.every((x) => x.ok), st: statusOf(c, step, checks.every((x) => x.ok), run) }
  })
  const roomClasses = rows.filter((r) => r.c.space)
  const lecturerOpen = state.tickets.filter((t) => t.source === 'lecturer' && isOpen(t))

  return (
    <>
      <PageHead
        title={role === 'lecturer' ? 'Rooms & class access' : 'Today’s classes'}
        sub={
          role === 'lecturer'
            ? 'Today’s classes, the room each one uses and whether it’s ready. Ask operations for help from any class.'
            : 'Every class using a smart room today. Prepare rooms, answer lecturers and hand rooms over after class.'
        }
      />
      <div className="metrics">
        <Metric label="Classes today" value={rows.length} foot={role === 'lecturer' ? 'From the faculty timetable' : 'Across smart rooms and online'} />
        <Metric label="Rooms ready" value={roomClasses.filter((r) => r.ready).length} foot={`of ${roomClasses.length} room-based classes`} />
        <Metric label="Hybrid classes" value={rows.filter((r) => r.c.hybrid).length} foot="Room plus Teams / Zoom" />
        {role === 'lecturer' ? (
          <Metric label="My open requests" value={mine.filter(isOpen).length} foot={`${mine.length} raised today`} />
        ) : (
          <Metric label="Lecturer requests open" value={lecturerOpen.length} foot={`${lecturerOpen.filter((t) => t.duringClass).length} during a class`} />
        )}
      </div>

      {role === 'lecturer' && (
        <Tabs
          value={tab}
          onChange={(t) => setParams(t === 'classes' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { id: 'classes', label: 'Today’s classes' },
            { id: 'requests', label: <>My support requests {openMine > 0 && <Badge tone="amber">{openMine}</Badge>}</> },
          ]}
        />
      )}

      {tab === 'requests' ? (
        <MyRequests focus={params.get('request')} />
      ) : (
        <>
          <p className="cj-route small">
            {role === 'lecturer' ? '1. Open your class → 2. Check the room → 3. Teach (in the room or on Teams / Zoom) → 4. Finish teaching' : '1. Prepare the room → 2. Answer lecturer requests → 3. Follow teaching → 4. Hand the room over'}
          </p>
          {role === 'management' && lecturerOpen.length > 0 && <LecturerRequestsPanel tickets={lecturerOpen} />}
          <Panel title={role === 'lecturer' ? 'My classes today' : 'Today’s faculty timetable'} sub="Wednesday, 21 October. Read from the university timetable." bodyClass="panel-body tight">
            <div className="cj-list">
              {rows.map(({ c, st, checks }) => {
                const pending = checks.filter((x) => !x.ok).length
                return (
                  <Link key={c.session.id} to={`${base(role)}/${c.session.id}`} className="cj-row">
                    <div className="cj-time">
                      {c.session.start}
                      <small>{c.session.end}</small>
                    </div>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <strong>
                        {c.course.code} · {c.session.title}
                      </strong>
                      <div className="xs muted">
                        {modeText(c)}
                        {role === 'management' && ` · ${courseLecturer(c.course.lecturerId)}`}
                      </div>
                      <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                        <Badge tone={st.tone}>{st.text}</Badge>
                        {pending > 0 && st.text === 'Preparation needed' && <span className="xs muted">{pending} check{pending > 1 ? 's' : ''} need attention</span>}
                        {checks.find((x) => x.ticket) && <Badge tone="plum">Help requested</Badge>}
                      </div>
                    </div>
                    <span className="btn sm secondary">
                      Open class <ArrowRight size={14} />
                    </span>
                  </Link>
                )
              })}
            </div>
          </Panel>
        </>
      )}
    </>
  )
}

function LecturerRequestsPanel({ tickets }: { tickets: Ticket[] }) {
  return (
    <Panel title="Help requests from lecturers" sub="Raised from a class. The room, class and device come with each one." bodyClass="panel-body tight" action={<Link to="/management/maintenance" className="link-btn">Open Maintenance</Link>}>
      <div className="list">
        {tickets.map((t) => (
          <Link key={t.id} to={`/management/maintenance?open=${t.id}`} className="list-item clickable" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="icon-tile sm" style={{ background: t.duringClass ? 'var(--red-50)' : 'var(--amber-50)', color: t.duringClass ? 'var(--red)' : 'var(--amber)' }}>
              <LifeBuoy size={16} />
            </div>
            <div className="grow">
              <div className="title">
                {t.room}: {t.device}
              </div>
              <div className="sub">
                {t.id} · {t.raisedBy?.split(' bin ')[0]} · {t.reported}
                {t.classRef ? ` · ${t.classRef.split(',')[0]}` : ''}
              </div>
            </div>
            {t.duringClass && <Badge tone="red">Class in progress</Badge>}
            <Badge tone={t.status === 'Open' ? 'amber' : 'blue'}>{t.assignee === 'Unassigned' ? 'Unassigned' : t.assignee.split(' (')[0]}</Badge>
          </Link>
        ))}
      </div>
    </Panel>
  )
}

// ---------------------------------------------------------------- class page

function ClassPage({ role, id }: { role: Role; id: string }) {
  const { state } = useDemo()
  const nav = useNavigate()
  const today = useToday(role)
  const journey = useClassJourney()
  const [helpOpen, setHelpOpen] = useState(false)
  const c = today.find((x) => x.session.id === id)
  if (!c) {
    return (
      <Empty icon={<GraduationCap size={28} />} title="Class not found">
        <Link to={base(role)}>Back to today’s classes</Link>
      </Empty>
    )
  }
  const run = state.classRuns[c.session.id]
  const step = stepOf(c, run)
  const checks = checksOf(c, state.devices, state.tickets, state.doorOverrides, run)
  const ready = checks.every((x) => x.ok)
  const st = statusOf(c, step, ready, run)
  const stepIdx = STEPS.findIndex((s) => s.id === step)
  const requests = state.tickets.filter((t) => t.source === 'lecturer' && (t.sessionId === c.session.id || (c.space && t.spaceId === c.space.id && isOpen(t))))
  const activity = [
    { time: '07:00', text: 'Class and room published from the faculty timetable.' },
    ...(c.session.status !== 'upcoming' && !run?.prepared && c.space ? [{ time: c.prepAt, text: `Room switched on by schedule at ${c.prepAt}.` }] : []),
    ...(c.session.status === 'live' && !run?.started ? [{ time: c.session.start, text: 'Class started.' }] : []),
    ...(c.session.status === 'ended' && !run ? [{ time: c.session.end, text: 'Class ended. Room handed over automatically.' }] : []),
    ...(run?.activity ?? []),
  ]
  const other = role === 'lecturer' ? `/management/classes/${c.session.id}` : `/lecturer/classes/${c.session.id}`

  // What the current step asks of this role
  const callout = (() => {
    if (step === 'checks') {
      if (!c.space)
        return {
          title: role === 'lecturer' ? 'Online class: nothing to prepare' : 'Online class: no room to prepare',
          text: 'Join through the existing Teams / Zoom invitation. No room controls, door or shutdown are involved.',
          actions: role === 'lecturer' ? [{ label: 'Start teaching', icon: <Radio size={15} />, on: () => journey.start(c), primary: true }] : [],
        }
      if (role === 'management')
        return isPrepared(c, run)
          ? { title: 'Ready for the lecturer', text: ready ? 'Every check is green. The lecturer can start when they arrive.' : 'The room is prepared, but a check still needs attention. See the readiness list below.', actions: [] }
          : { title: 'Prepare the room for this class', text: `Switch on the lights, air-con and teaching equipment in ${c.space.name} before ${c.session.start}. Devices that don’t respond are listed.`, actions: [{ label: 'Prepare room', icon: <Power size={15} />, on: () => journey.prepare(c), primary: true }] }
      return {
        title: ready ? 'Your room is ready' : 'Check the room before you teach',
        text: ready
          ? `${c.space.name} is prepared. Start teaching when you’re in the room${c.hybrid ? ' and joined to Teams / Zoom' : ''}.`
          : `Operations prepare ${c.space.name} before class. ${checks.filter((x) => !x.ok).length} check${checks.filter((x) => !x.ok).length > 1 ? 's' : ''} still need attention. You can start anyway, and ask for help if you need it.`,
        actions: [
          { label: 'Start teaching', icon: <Radio size={15} />, on: () => journey.start(c), primary: true },
          { label: 'Ask operations for help', icon: <LifeBuoy size={15} />, on: () => setHelpOpen(true) },
        ],
      }
    }
    if (step === 'teaching')
      return role === 'lecturer'
        ? {
            title: 'Your class is in progress',
            text: 'Use the room controls below. If something doesn’t respond, operations are told straight away. Starting a class doesn’t mark attendance.',
            actions: [
              ...(c.session.status === 'live' ? [{ label: 'Open live class', icon: <Radio size={15} />, on: () => nav(`/lecturer/live/${c.session.id}`), gold: true }] : []),
              { label: 'Finish teaching', icon: <CheckCircle2 size={15} />, on: () => journey.finish(c), primary: c.session.status !== 'live' },
              { label: 'Ask operations for help', icon: <LifeBuoy size={15} />, on: () => setHelpOpen(true) },
            ],
          }
        : { title: 'Teaching in progress', text: 'Watch for help requests from the lecturer. Room controls and door access are linked below.', actions: [] }
    if (step === 'handover') {
      const next = c.nextInRoom
      return role === 'lecturer'
        ? { title: 'Teaching finished · Operations hand the room over', text: next ? `Another class uses ${c.space?.name} at ${next.start}, so the room stays on.` : `Last class in ${c.space?.name} today. Operations check it’s empty, then switch it off.`, actions: [] }
        : {
            title: 'Hand the room over',
            text: next ? `Another class uses ${c.space?.name} at ${next.start}. Keep the equipment on instead of switching it off.` : 'Last class in the room today. Check the people counter shows it’s empty, then switch the room off. Doors and sensors stay as they are.',
            actions: [{ label: next ? 'Keep room ready and complete' : 'Check room is empty and switch off', icon: next ? <CheckCircle2 size={15} /> : <Power size={15} />, on: () => journey.handover(c), primary: true }],
          }
    }
    return {
      title: run?.handover?.kind === 'shutdown' ? 'Class completed · Room switched off' : 'Class completed',
      text: run?.handover?.detail ?? (c.space ? 'The room was handed over after class.' : 'Online class finished.'),
      actions: [],
    }
  })()

  return (
    <>
      <div className="crumbs">
        <Link to={base(role)}>{role === 'lecturer' ? 'Rooms & class access' : 'Today’s classes'}</Link> / {c.course.code}
      </div>
      <PageHead
        title={`${c.course.code} · ${c.session.title}`}
        sub={`Today · ${c.session.start}–${c.session.end} · ${modeText(c)}`}
        actions={
          <Link to={base(role)} className="btn secondary">
            <ArrowLeft size={15} /> All classes
          </Link>
        }
      />

      <div className="cj-status">
        <div className="row wrap" style={{ gap: 10 }}>
          <Badge tone={st.tone}>{st.text}</Badge>
          <span className="xs muted">
            {c.course.code} · Faculty timetable · {lecturerName.split(' bin ')[0]}
          </span>
        </div>
        <Link to={other} className="link-btn xs">
          {role === 'lecturer' ? 'See operations view' : 'See lecturer view'} <ArrowRight size={12} />
        </Link>
      </div>

      <ol className="cj-steps" aria-label="Class journey">
        {STEPS.map((s, i) => (
          <li key={s.id} className={i < stepIdx || step === 'completed' ? 'done' : i === stepIdx ? 'on' : ''}>
            <span className="cj-dot">{i < stepIdx || step === 'completed' ? <CheckCircle2 size={16} /> : i + 1}</span>
            <span>
              <strong>{s.label}</strong>
              <small>{i < stepIdx || step === 'completed' ? 'Done' : i === stepIdx ? 'Current step' : 'Up next'}</small>
            </span>
          </li>
        ))}
      </ol>

      <div className={`cj-callout ${step}`}>
        <div className="grow">
          <h3>{callout.title}</h3>
          <p>{callout.text}</p>
        </div>
        {callout.actions.length > 0 && (
          <div className="row wrap" style={{ gap: 8 }}>
            {callout.actions.map((a) => (
              <button key={a.label} className={`btn ${'gold' in a && a.gold ? 'gold' : 'primary' in a && a.primary ? '' : 'secondary'}`} onClick={a.on}>
                {a.icon} {a.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid g-main-side">
        <div className="stack">
          <Panel title="Teaching arrangement">
            <dl className="kv">
              <dt>Class mode</dt>
              <dd>{c.space ? (c.hybrid ? 'Hybrid: in the room, with online students on Teams / Zoom' : 'Physical, in the room') : 'Online only on Teams / Zoom'}</dd>
              <dt>Lecturer</dt>
              <dd>{lecturerName} · On campus</dd>
              <dt>Room</dt>
              <dd>{c.space ? `${roomLabel(c.space)}, ${c.space.type.toLowerCase()}, ${c.space.capacity} seats` : 'No physical room'}</dd>
              <dt>Students</dt>
              <dd>{c.course.enrolled} enrolled</dd>
              {c.space && (
                <>
                  <dt>Room preparation</dt>
                  <dd>{c.prepAt} · Operations switch the room on before class</dd>
                  <dt>Room access</dt>
                  <dd>
                    {c.access.from}–{c.access.to} · Door unlocked for the class
                  </dd>
                  <dt>After class</dt>
                  <dd>{c.nextInRoom ? `Kept on for ${c.nextInRoom.start} class in the same room` : 'Checked empty, then switched off'}</dd>
                </>
              )}
            </dl>
          </Panel>

          {c.space && step !== 'completed' && (
            <Panel title="Room readiness" sub="Live from the room’s devices, door and open requests">
              <div className="cj-checks">
                {checks.map((k) => (
                  <div key={k.id} className="cj-check">
                    {k.ok ? <CheckCircle2 size={18} className="ok" /> : <AlertTriangle size={18} className="warn" />}
                    <div className="grow">
                      <strong>{k.label}</strong>
                      <p>{k.detail}</p>
                      {k.ticket && (
                        <p className="cj-ticket">
                          <LifeBuoy size={13} /> {role === 'lecturer' ? 'Operations told' : 'Lecturer request'} · {k.ticket.id} · {k.ticket.assignee === 'Unassigned' ? 'waiting for a technician' : `${k.ticket.assignee.split(' (')[0]} assigned`}
                          {role === 'management' && (
                            <Link to={`/management/maintenance?open=${k.ticket.id}`} className="link-btn xs" style={{ marginLeft: 8 }}>
                              Handle
                            </Link>
                          )}
                        </p>
                      )}
                    </div>
                    <Badge tone={k.ok ? 'green' : 'amber'}>{k.ok ? 'Ready' : 'Action needed'}</Badge>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {c.space && step !== 'completed' && <RoomControls c={c} role={role} />}
        </div>

        <div className="stack">
          {role === 'lecturer' ? (
            <Panel title="Classroom support" sub="Operations get the room, this class and your location with every request.">
              <button className="btn block" onClick={() => setHelpOpen(true)}>
                <LifeBuoy size={15} /> Ask operations for help
              </button>
              {requests.length > 0 && (
                <div className="stack mt-2" style={{ gap: 10 }}>
                  {requests.map((t) => (
                    <RequestCard key={t.id} t={t} compact />
                  ))}
                </div>
              )}
              <Link to="/lecturer/classes?tab=requests" className="link-btn small mt-2" style={{ display: 'inline-flex', gap: 4 }}>
                Track all my support requests <ArrowRight size={13} />
              </Link>
            </Panel>
          ) : (
            <>
              {requests.length > 0 && (
                <Panel title="Lecturer requests for this class" bodyClass="panel-body tight">
                  <div className="list">
                    {requests.map((t) => (
                      <Link key={t.id} to={`/management/maintenance?open=${t.id}`} className="list-item clickable" style={{ textDecoration: 'none', color: 'inherit' }}>
                        <Wrench size={16} />
                        <div className="grow">
                          <div className="title">{t.device}</div>
                          <div className="sub">
                            {t.id} · {t.reported}
                          </div>
                        </div>
                        <Badge tone={t.status === 'Resolved' ? 'green' : t.status === 'Open' ? 'amber' : 'blue'}>{t.status}</Badge>
                      </Link>
                    ))}
                  </div>
                </Panel>
              )}
              {c.space && (
                <Panel title="Connected operations" bodyClass="panel-body tight">
                  <div className="cj-links">
                    <Link to={`/management/rooms?room=${c.space.id}`}>Smart room controls and device health</Link>
                    <Link to="/management/doors">Door access and timers</Link>
                    <Link to="/management/automation">Automation and switch-off rules</Link>
                    <Link to="/management/maintenance">Maintenance tickets</Link>
                    <Link to="/management/attendance">Room attendance records</Link>
                  </div>
                </Panel>
              )}
            </>
          )}

          <Panel title="Class activity" bodyClass="panel-body">
            <ol className="inc-timeline">
              {activity.map((a, k) => (
                <li key={k}>
                  <span className="num xs muted">{a.time}</span>
                  <p className="small">{a.text}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      {helpOpen && <HelpModal c={c} onClose={() => setHelpOpen(false)} />}
    </>
  )
}

// ---------------------------------------------------------------- room controls

function RoomControls({ c, role }: { c: TodayClass; role: Role }) {
  const { state, update, audit, toast } = useDemo()
  const help = useRoomHelp()
  const sp = c.space!
  const devices = state.devices.filter((d) => d.spaceId === sp.id && isSwitch(d.type))
  const door = sp.doorId ? state.doorOverrides[sp.doorId] : undefined
  const ticketOf = (d: Device) => state.tickets.find((t) => isOpen(t) && t.deviceIds?.includes(d.id))

  const fail = (list: Device[]) => {
    if (role !== 'lecturer') {
      toast(`${list.map((d) => deviceLabel(d.type)).join(', ')} not responding. Check Maintenance.`, 'warn')
      return
    }
    const r = help.raise({ space: sp, devices: list, category: deviceLabel(list[0].type), how: 'controls', sessionId: c.session.id })
    if (r.isNew) toast(`${list.map((d) => deviceLabel(d.type)).join(', ')} didn’t respond. Operations have been told (${r.id}).`, 'warn')
  }

  const set = (d: Device, on: boolean) => {
    if (d.status === 'Offline') return fail([d])
    update((s) => ({ ...s, deviceState: { ...s.deviceState, [d.id]: { ...stateOf(s.deviceState, d), on, ...(d.type === 'Lights' && on ? { level: 100 } : {}) } } }))
    audit({ area: 'Devices', action: on ? 'Switched on' : 'Switched off', target: d.name, detail: `From the class page (${c.course.code})`, actor: role === 'lecturer' ? lecturerName : undefined })
  }

  const all = (on: boolean) => {
    const { next, live } = sceneStates(state.devices.filter((d) => d.spaceId === sp.id), state.deviceState, on ? 'on' : 'off')
    update((s) => ({ ...s, deviceState: { ...s.deviceState, ...next } }))
    const down = devices.filter((d) => d.status === 'Offline')
    if (down.length && on) fail(down)
    else toast(`${live} devices switched ${on ? 'on' : 'off'} in ${sp.name}.`)
  }

  return (
    <Panel
      title="Room controls"
      sub={role === 'lecturer' ? `Control ${sp.name} from here. If a device doesn’t respond, operations are told automatically.` : `Control ${sp.name} for this class.`}
      action={
        <div className="row" style={{ gap: 6 }}>
          <button className="btn xs secondary" onClick={() => all(true)}>
            All on
          </button>
          <button className="btn xs secondary" onClick={() => all(false)}>
            All off
          </button>
        </div>
      }
    >
      <div className="cj-devices">
        {devices.map((d) => {
          const s = stateOf(state.deviceState, d)
          const down = d.status === 'Offline'
          const t = down ? ticketOf(d) : undefined
          return (
            <div key={d.id} className={`cj-dev ${down ? 'down' : s.on ? 'on' : ''}`}>
              <div className="row" style={{ gap: 10 }}>
                <span className="cj-dev-ico">{iconFor(d.type, 18)}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <strong>{deviceLabel(d.type)}</strong>
                  <span className="xs muted">{down ? `Not responding · last seen ${d.lastSeen}` : s.on ? `On${d.type === 'Lights' && s.level < 100 ? `, ${s.level}%` : ''}` : 'Off'}</span>
                </div>
              </div>
              <Seg value={down ? '' : s.on ? 'on' : 'off'} onChange={(v) => set(d, v === 'on')} options={[{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }]} />
              {down && <p className="cj-dev-note">{t ? `${role === 'lecturer' ? 'Operations told' : 'Lecturer request'} · ${t.id} · ${t.assignee === 'Unassigned' ? 'waiting for a technician' : `${t.assignee.split(' (')[0]} assigned`}` : role === 'lecturer' ? 'Try it: operations are told if it doesn’t respond.' : 'Not responding. Check Maintenance.'}</p>}
            </div>
          )
        })}
      </div>
      <p className="xs muted mt-2 row" style={{ gap: 6 }}>
        <DoorClosed size={14} /> Door: {door?.locked ? 'locked by operations' : `unlocked for the class, ${c.access.from} to ${c.access.to}`}. Doors are managed by operations.
      </p>
    </Panel>
  )
}

// ---------------------------------------------------------------- ask for help

function HelpModal({ c, onClose }: { c: TodayClass; onClose: () => void }) {
  const help = useRoomHelp()
  const { state, toast } = useDemo()
  const step = stepOf(c, state.classRuns[c.session.id])
  const [cat, setCat] = useState<string>(HELP_CATEGORIES[0])
  const [now, setNow] = useState<'yes' | 'no'>(step === 'teaching' ? 'yes' : 'no')
  const [text, setText] = useState('')
  const needText = cat === 'Something else'
  const send = () => {
    if (!c.space) return
    const r = help.raise({ space: c.space, category: cat, note: text.trim() || undefined, how: 'form', duringClass: now === 'yes', sessionId: c.session.id })
    if (r.isNew) toast(`Sent to operations as ${r.id}. You’ll be told when someone is on it.`)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Ask operations for help"
      sub={`${c.course.code} · ${c.session.start}–${c.session.end} · ${c.space ? roomLabel(c.space) : 'Online'}`}
      foot={
        <>
          <button className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" disabled={!c.space || (needText && !text.trim())} onClick={send}>
            <LifeBuoy size={15} /> Send to operations
          </button>
        </>
      }
    >
      {!c.space ? (
        <p className="small muted">This is an online class with no room. For Teams or Zoom problems, contact the ICT service desk.</p>
      ) : (
        <>
          <div className="field">
            <label htmlFor="hl-cat">What needs help?</label>
            <select id="hl-cat" className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
              {HELP_CATEGORIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Is your class affected right now?</label>
            <Seg
              value={now}
              onChange={setNow}
              options={[
                { id: 'yes', label: 'Yes, during class' },
                { id: 'no', label: 'No, before class' },
              ]}
            />
            {now === 'yes' && <p className="xs muted mt-1">Sent as high priority.</p>}
          </div>
          <div className="field">
            <label htmlFor="hl-text">Details {needText ? '' : '(optional)'}</label>
            <textarea id="hl-text" className="input" rows={3} placeholder="For example: the projector shows no signal from the podium laptop" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="cj-context xs">
            <strong>Sent with your request:</strong> {roomLabel(c.space)}, {c.course.code} {c.session.start}–{c.session.end}, {lecturerName.split(' bin ')[0]}, on campus.
          </div>
        </>
      )}
    </Modal>
  )
}

// ---------------------------------------------------------------- requests

function RequestCard({ t, compact = false, focus = false }: { t: Ticket; compact?: boolean; focus?: boolean }) {
  const help = useRoomHelp()
  const done = t.status === 'Resolved'
  const hist = t.history ?? []
  const shown = compact ? hist.slice(-2) : hist
  return (
    <div className={`cj-req ${focus ? 'focus' : ''}`} id={`req-${t.id}`}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <strong className="small">{t.device}</strong>
        <Badge tone={done ? (t.confirmed === 'fixed' ? 'green' : 'blue') : t.status === 'Open' ? 'amber' : 'blue'}>{done ? (t.confirmed === 'fixed' ? 'Fixed · Confirmed' : 'Fixed') : t.status === 'Open' ? 'Sent' : 'Technician assigned'}</Badge>
      </div>
      <div className="xs muted">
        {t.id} · {t.room}
        {t.classRef ? ` · ${t.classRef.split(',')[0]}` : ''} · {t.assignee === 'Unassigned' ? 'Waiting for a technician' : t.assignee}
      </div>
      {t.note && <p className="xs" style={{ margin: '6px 0 0' }}>“{t.note}”</p>}
      <ol className="cj-req-hist">
        {shown.map((h, k) => (
          <li key={k} className={h.who}>
            <span className="num">{h.time}</span> {h.text}
          </li>
        ))}
      </ol>
      {done && !t.confirmed && (
        <div className="cj-confirm">
          <span className="xs strong">Is it working now?</span>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn xs success" onClick={() => help.confirm(t, true)}>
              <CheckCircle2 size={13} /> Working now
            </button>
            <button className="btn xs secondary" onClick={() => help.confirm(t, false)}>
              Still not working
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function MyRequests({ focus }: { focus: string | null }) {
  const { state } = useDemo()
  const mine = lecturerTickets(state.tickets)
  useEffect(() => {
    if (focus) document.getElementById(`req-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focus])
  const open = mine.filter((t) => isOpen(t) || !t.confirmed)
  const closed = mine.filter((t) => !open.includes(t))
  if (!mine.length)
    return (
      <Panel>
        <Empty icon={<LifeBuoy size={28} />} title="No support requests yet">
          Open a class and use the room controls or “Ask operations for help”. Requests appear here with live updates from operations.
        </Empty>
      </Panel>
    )
  return (
    <div className="grid g-2" style={{ alignItems: 'start' }}>
      <Panel title="In progress" sub="Waiting for operations, or for you to confirm the fix">
        <div className="stack" style={{ gap: 10 }}>
          {open.length ? open.map((t) => <RequestCard key={t.id} t={t} focus={focus === t.id} />) : <p className="small muted">Nothing in progress.</p>}
        </div>
      </Panel>
      <Panel title="Closed" sub="Fixed and confirmed by you">
        <div className="stack" style={{ gap: 10 }}>
          {closed.length ? closed.map((t) => <RequestCard key={t.id} t={t} focus={focus === t.id} />) : <p className="small muted">Nothing closed yet.</p>}
        </div>
      </Panel>
    </div>
  )
}

