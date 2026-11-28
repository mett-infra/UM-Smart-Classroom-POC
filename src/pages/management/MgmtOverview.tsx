import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowRight, BarChart3, BookOpen, Building2, CheckCircle2, ClipboardCheck, Download, FileSpreadsheet, LifeBuoy, Megaphone, Radio, ShieldAlert, Wrench } from 'lucide-react'
import { PageHead, Panel, Badge, LiveBadge, Empty } from '../../components/ui'
import { faculties } from '../../data/mock'
import { useDemo, type ActivityItem } from '../../store/DemoStore'
import { campusSessions } from './liveData'
import { downloadCsv } from './csv'
import '../../styles/management.css'

/*
  Overview: today's operations only. What needs attention now, what is live, what just happened.
  Trends and analytics live in Reports, Dashboard tab.
*/

const activityIcon: Record<ActivityItem['kind'], ReactNode> = {
  live: <Radio size={16} />,
  submit: <ClipboardCheck size={16} />,
  ticket: <Wrench size={16} />,
  announce: <Megaphone size={16} />,
  grade: <CheckCircle2 size={16} />,
  room: <Building2 size={16} />,
  material: <BookOpen size={16} />,
  network: <ShieldAlert size={16} />,
}

export default function MgmtOverview() {
  const { state, update, toast } = useDemo()
  const liveNow = faculties.reduce((s, f) => s + f.liveNow, 0)
  const totalStudents = faculties.reduce((s, f) => s + f.students, 0)
  const avgAttendance = Math.round(faculties.reduce((s, f) => s + f.attendance * f.students, 0) / totalStudents)
  const subRooms = state.spaces.filter((r) => r.kind === 'sub' && r.state !== 'Deactivated')
  const available = subRooms.filter((r) => r.state === 'Operational').length

  // Needs attention: lecturer requests first, then high-priority tickets, then the newest network alert.
  const lecturerAsks = state.tickets.filter((t) => t.source === 'lecturer' && t.status !== 'Resolved').sort((a, b) => Number(!!b.duringClass) - Number(!!a.duringClass))
  const highTickets = state.tickets.filter((t) => t.source !== 'lecturer' && t.priority === 'High' && t.status !== 'Resolved')
  const openInc = state.incidents.filter((i) => !['Resolved', 'False positive'].includes(i.status))
  const alert = state.incidents.find((i) => i.status === 'New' && !state.dismissedIncidents.includes(i.id))
  const dismiss = (id: string) => {
    update((s) => ({ ...s, dismissedIncidents: [...s.dismissedIncidents, id] }))
    toast('Alert dismissed. The incident stays open in Network incidents.', 'info')
  }
  const attention = lecturerAsks.length + highTickets.length + (alert ? 1 : 0)
  const issues = campusSessions.filter((s) => s.health === 'Degraded').length

  const exportCsv = () => {
    downloadCsv('um-overview-today-sample.csv', [
      ['Type', 'Reference', 'Where', 'What', 'Status'],
      ...lecturerAsks.map((t) => ['Lecturer request', t.id, t.room, t.device, t.status]),
      ...highTickets.map((t) => ['Maintenance', t.id, t.room, t.device, t.status]),
      ...openInc.map((i) => ['Network incident', i.id, i.location, i.title, i.status]),
      ...campusSessions.map((s) => ['Live session', s.code, s.room, s.title, `${s.attendees} of ${s.enrolled} joined, stream ${s.health.toLowerCase()}`]),
    ])
    toast('Today’s operations exported as CSV with sample data.')
  }

  return (
    <>
      <p className="mg-print-note">UM Smart Classroom overview, Wednesday 21 October 2026. Sample data prepared for a proof of concept.</p>
      <PageHead
        title="Good morning, Prof. Lim"
        sub={`Wednesday, 21 October 2026 · Teaching week 7. ${attention ? `${attention} item${attention > 1 ? 's' : ''} need${attention > 1 ? '' : 's'} your attention.` : 'Nothing needs your attention right now.'}`}
        actions={
          <>
            <button className="btn secondary" onClick={exportCsv}>
              <FileSpreadsheet size={16} /> Export CSV
            </button>
            <button
              className="btn"
              onClick={() => {
                toast('Opening the print dialog. Choose "Save as PDF" to download.', 'info')
                setTimeout(() => window.print(), 300)
              }}
            >
              <Download size={16} /> Download overview (PDF)
            </button>
          </>
        }
      />

      <div className="ov-strip">
        <div className="ov-kpi">
          <strong className="num">{liveNow}</strong>
          <div>
            <span>Live sessions</span>
            <small>Across 8 faculties{issues ? `, ${issues} stream issue${issues > 1 ? 's' : ''}` : ''}</small>
          </div>
        </div>
        <div className="ov-kpi">
          <strong className="num">
            {available} / {subRooms.length}
          </strong>
          <div>
            <span>Smart rooms operational</span>
            <small>Across campus</small>
          </div>
        </div>
        <div className="ov-kpi">
          <strong className="num">{avgAttendance}%</strong>
          <div>
            <span>Average attendance</span>
            <small>
              <span className="delta-down">1 pt</span> below week 6
            </small>
          </div>
        </div>
      </div>

      <Panel title="Needs attention" sub={attention ? 'Handle these first. Everything else is running normally.' : undefined} bodyClass="panel-body tight">
        {attention === 0 ? (
          <Empty icon={<CheckCircle2 size={28} />} title="All clear">
            No lecturer requests, high-priority tickets or new network alerts.
          </Empty>
        ) : (
          <>
            {lecturerAsks.length > 0 && (
              <section className="ov-sec">
                <div className="ov-sec-head">
                  <span>Lecturers asking for help · {lecturerAsks.length}</span>
                  <Link to="/management/classes" className="btn xs secondary">
                    Today’s classes
                  </Link>
                </div>
                {lecturerAsks.map((t) => (
                  <Link key={t.id} to={`/management/maintenance?open=${t.id}`} className="ov-row">
                    <span className="icon-tile sm" style={{ background: 'var(--plum-50)', color: 'var(--plum)' }}>
                      <LifeBuoy size={16} />
                    </span>
                    <div className="grow">
                      <strong>{t.device}</strong>
                      <span>
                        {t.room} · {t.raisedBy?.split(' bin ')[0]} · {t.id}, {t.reported}
                      </span>
                    </div>
                    {t.duringClass && <Badge tone="red">Class in progress</Badge>}
                    <Badge tone={t.status === 'Open' ? 'amber' : 'blue'}>{t.assignee === 'Unassigned' ? 'Unassigned' : t.assignee.split(' (')[0]}</Badge>
                  </Link>
                ))}
              </section>
            )}

            {highTickets.length > 0 && (
              <section className="ov-sec">
                <div className="ov-sec-head">
                  <span>Maintenance · high priority</span>
                  <Link to="/management/maintenance" className="btn xs secondary">
                    View all tickets
                  </Link>
                </div>
                {highTickets.map((t) => (
                  <Link key={t.id} to={`/management/maintenance?open=${t.id}`} className="ov-row">
                    <span className="icon-tile sm" style={{ background: 'var(--red-50)', color: 'var(--red)' }}>
                      <AlertTriangle size={16} />
                    </span>
                    <div className="grow">
                      <strong>{t.device}</strong>
                      <span>
                        {t.room} · {t.id}
                      </span>
                    </div>
                    <Badge tone={t.status === 'Open' ? 'amber' : 'blue'}>{t.status}</Badge>
                  </Link>
                ))}
              </section>
            )}

            {(alert || openInc.length > 0) && (
              <section className="ov-sec">
                <div className="ov-sec-head">
                  <span>Network incidents · {openInc.length} open</span>
                  <Link to="/management/network" className="btn xs secondary">
                    Open incidents
                  </Link>
                </div>
                {alert ? (
                  <div className={`ov-alert ${alert.severity === 'High' ? 'high' : ''}`}>
                    <span className="icon-tile sm" style={{ background: '#fff', color: alert.severity === 'High' ? 'var(--red)' : 'var(--amber)' }}>
                      <ShieldAlert size={16} />
                    </span>
                    <div className="grow">
                      <strong>{alert.title}</strong>
                      <span>
                        {alert.id} · {alert.location} · {alert.detected}
                      </span>
                    </div>
                    <Badge tone={alert.severity === 'High' ? 'red' : 'amber'}>{alert.severity} severity</Badge>
                    <div className="row" style={{ gap: 6 }}>
                      <Link to={`/management/network?open=${alert.id}`} className="btn sm">
                        Review incident
                      </Link>
                      <button className="btn sm secondary" onClick={() => dismiss(alert.id)}>
                        Dismiss alert
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="small muted" style={{ margin: '4px 20px 16px' }}>
                    No new alerts. Open incidents are being handled in Network incidents.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </Panel>

      <div className="grid g-main-side mt-2">
        <Panel
          title="Live now"
          sub={`${liveNow} sessions across campus, ${campusSessions.length} monitored here`}
          action={
            <Link to="/management/live" className="btn secondary sm">
              Open live operations
            </Link>
          }
          bodyClass="panel-body tight"
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Room</th>
                  <th className="num">Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {campusSessions.slice(0, 6).map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.code}</strong> · {s.title.split(',')[0]}
                    </td>
                    <td className="small">{s.room}</td>
                    <td className="num small">{s.attendees}</td>
                    <td>{s.health === 'Degraded' ? <Badge tone="red">Degraded</Badge> : <LiveBadge />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="stack">
          <Panel title="Recent activity" sub="Across the platform today" bodyClass="panel-body tight">
            <div className="list">
              {state.activity.slice(0, 6).map((a) => (
                <div className="list-item" key={a.id}>
                  <div className="icon-tile sm">{activityIcon[a.kind] ?? <Activity size={16} />}</div>
                  <div className="grow">
                    <div className="title">{a.text}</div>
                    <div className="sub">{a.sub}</div>
                  </div>
                  <span className="xs muted num">{a.time}</span>
                </div>
              ))}
            </div>
          </Panel>
          <Link to="/management/reports" className="ov-reports">
            <BarChart3 size={18} />
            <span className="grow">
              <strong>Trends and analytics</strong>
              <small>Attendance by faculty, engagement and usage are in Reports</small>
            </span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </>
  )
}
