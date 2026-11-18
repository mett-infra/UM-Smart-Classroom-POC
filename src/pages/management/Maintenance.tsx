import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, GraduationCap, Search, Send, Wrench } from 'lucide-react'
import { Badge, Empty, Metric, Modal, PageHead, Panel, statusTone } from '../../components/ui'
import type { Ticket } from '../../data/types'
import { useDemo } from '../../store/DemoStore'
import { isOpen, useRoomHelp } from '../../lib/roomHelp'
import '../../styles/management.css'
import '../../styles/smartcampus.css'
import '../../styles/classjourney.css'

const technicians = ['Unassigned', 'Azlan (ICT)', 'Mei Fong (ICT)', 'Kumar (ICT)', 'Hafizah (Facilities)']

interface TicketDetail {
  raisedBy: string
  deviceId: string
  impact: string
  description: string
  signals: string[]
  steps: string[]
  history: { time: string; text: string }[]
}

// Detailed sample descriptions for each ticket. In production these come from device health monitoring and the ICT service desk.
const details: Record<string, TicketDetail> = {
  'SC-1042': {
    raisedBy: 'Device health monitoring (automatic)',
    deviceId: 'ENG-EA-112-CM5',
    impact: 'Hybrid tutorial affected, 25 students online could not hear the lecturer.',
    description: 'During the 10:00 Thermodynamics tutorial the ceiling microphone stopped sending audio to the hybrid stream. Online students reported in the class chat that the lecturer went silent. The microphone stopped responding to health checks at 10:11.',
    signals: ['Last heartbeat 10:11:42', 'Audio level 0 dB for more than 3 minutes', 'Power over Ethernet port: on', 'Firmware 3.2.1 (current)'],
    steps: ['Check the network cable at the ceiling junction above row 3.', 'Restart the microphone from the room controller.', 'If it still does not respond, swap in the spare microphone from the Engineering AV store.'],
    history: [
      { time: '10:11', text: 'Microphone stopped responding to health checks.' },
      { time: '10:14', text: 'Ticket opened automatically with high priority because a live class was affected.' },
    ],
  },
  'SC-1041': {
    raisedBy: 'Lecturer feedback, confirmed by device logs',
    deviceId: 'FSKTM-DK1-ID3',
    impact: 'Lecturers fall back to the HDMI cable at the podium.',
    description: 'The wireless display adapter in DK1 drops the connection every 10 to 15 minutes when a lecturer shares from a laptop. The display returns to the home screen and the lecturer must reconnect.',
    signals: ['7 disconnects this morning', 'Wi-Fi channel 44 congested during peak hours', 'Adapter temperature normal'],
    steps: ['Move the adapter to a less busy Wi-Fi channel.', 'Update the adapter firmware to the latest version.', 'Test with two laptops for 30 minutes before closing.'],
    history: [
      { time: '09:02', text: 'Ticket opened after the third disconnect in one class.' },
      { time: '09:20', text: 'Assigned to Azlan (ICT).' },
    ],
  },
  'SC-1038': {
    raisedBy: 'Device health monitoring (automatic)',
    deviceId: 'FBE-B-204-RC0',
    impact: 'Room scenes and voice commands are unavailable in B-204. Manual wall controls still work.',
    description: 'The room controller in Smart Room B-204 keeps losing its network connection and reports as stale. Scenes such as Start class do not reach the devices until it reconnects.',
    signals: ['Last update 18 minutes ago', 'Reconnected 4 times since 08:00', 'Switch port shows errors'],
    steps: ['Replace the patch cable between the controller and the wall port.', 'Ask network operations to check switch port FBE-L2-SW2 port 14.', 'Run a Start class scene to confirm all devices respond.'],
    history: [{ time: 'Yesterday 16:40', text: 'Ticket opened automatically after repeated disconnects.' }],
  },
  'SC-1035': {
    raisedBy: 'Scheduled maintenance',
    deviceId: 'Lecture Theatre D display',
    impact: 'None if done outside teaching hours.',
    description: 'A firmware update is available for the interactive display in Lecture Theatre D. It fixes a touch calibration issue reported by the vendor.',
    signals: ['Current firmware 5.0.4', 'Available firmware 5.1.0'],
    steps: ['Install the update after 18:00 when the room is free.', 'Check touch calibration at the four corners.'],
    history: [{ time: '19 Oct', text: 'Scheduled for this week by Mei Fong (ICT).' }],
  },
  'SC-1031': {
    raisedBy: 'ICT lab team',
    deviceId: 'Makmal 1 workstations',
    impact: 'Makmal 1 is under maintenance. Classes moved to Makmal 3.',
    description: 'Twelve workstations in Makmal 1 fail to start the lab image after the latest update. They need to be reimaged before the room can be used again.',
    signals: ['12 of 60 workstations fail to start the image', 'Room set to Under maintenance in Campus setup'],
    steps: ['Reimage the 12 workstations from the lab image server.', 'Run the start-up check on every workstation.', 'Set Makmal 1 back to Operational in Campus setup.'],
    history: [
      { time: '18 Oct', text: 'Ticket opened by the ICT lab team.' },
      { time: '18 Oct', text: 'Room set to Under maintenance. Timetable moved to Makmal 3.' },
    ],
  },
  'SC-1027': {
    raisedBy: 'Lecturer feedback',
    deviceId: 'Dewan Kuliah Perubatan 2 camera',
    impact: 'Fixed. No impact now.',
    description: 'The tracking camera preset for the podium had drifted, so the lecturer was partly out of frame for online students.',
    signals: ['Preset 1 re-saved', 'Tracking tested for 20 minutes'],
    steps: ['No further action needed.'],
    history: [
      { time: '16 Oct', text: 'Reported by the lecturer after class.' },
      { time: '16 Oct', text: 'Preset re-saved and tested. Ticket resolved.' },
    ],
  },
}

const fallback = (t: Ticket): TicketDetail => ({
  raisedBy: 'Device health monitoring (automatic)',
  deviceId: t.device,
  impact: 'Being assessed.',
  description: `${t.device} in ${t.room} needs attention. The issue was detected at ${t.reported}.`,
  signals: ['Details are collected from the device when the ticket opens.'],
  steps: ['Check the device on site.', 'Update this ticket with what you find.'],
  history: [{ time: t.reported, text: 'Ticket opened.' }],
})

// Steps suggested for a lecturer's request, by what stopped working.
const lecturerSteps = (t: Ticket) => {
  const c = `${t.category} ${t.device}`.toLowerCase()
  if (/air|ac\b/.test(c)) return ['Check the AC unit’s power and the IR controller’s line of sight.', 'Re-pair the IR controller from Campus setup if it shows offline.', 'Switch it on from Smart rooms to confirm, then record the fix.']
  if (/light|fan/.test(c)) return ['Check the smart relay behind the switch and the circuit breaker.', 'Confirm the relay reports online in Smart rooms.', 'Switch it on and off from Smart rooms to confirm.']
  if (/projector|display|board/.test(c)) return ['Check power and the network or RS-232 cable.', 'Restart the device and test the input the lecturer uses.']
  if (/mic|audio|camera/.test(c)) return ['Check the PoE cable and the room controller.', 'Test audio or video with the lecturer before closing.']
  if (/door/.test(c)) return ['Check the door controller and lock power supply.', 'If urgent, unlock from Door access with a reason.']
  if (/network|wi-?fi/.test(c)) return ['Check the room’s access point and switch port.', 'Look for an open incident in Network incidents.']
  return ['Call the lecturer if the request is unclear.', 'Visit the room and record what you find.']
}

export default function Maintenance() {
  const { state } = useDemo()
  const help = useRoomHelp()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All statuses')
  const openId = params.get('open')
  const setOpenId = (id: string | null) => setParams(id ? { open: id } : {}, { replace: true })

  const tickets = state.tickets
  const openCount = tickets.filter((t) => t.status !== 'Resolved').length
  const highOpen = tickets.filter((t) => t.status !== 'Resolved' && t.priority === 'High').length
  const total = state.devices.length
  const healthy = state.devices.filter((d) => d.status === 'Online').length
  const needle = q.trim().toLowerCase()
  const fromLecturers = tickets.filter((t) => t.source === 'lecturer' && isOpen(t)).length
  // Open lecturer requests first (class in progress at the very top), then everything else in the usual order.
  const rank = (t: Ticket) => (t.source === 'lecturer' && isOpen(t) ? (t.duringClass ? 0 : 1) : 2)
  const shown = tickets
    .filter((t) => (!needle || `${t.id} ${t.room} ${t.device} ${t.assignee} ${t.raisedBy ?? ''}`.toLowerCase().includes(needle)) && (status === 'All statuses' || (status === 'From lecturers' ? t.source === 'lecturer' : t.status === status)))
    .sort((a, b) => rank(a) - rank(b))
  const current = tickets.find((t) => t.id === openId) ?? null

  // Lecturer requests need a note on what was fixed, so they are resolved from the ticket details.
  const resolve = (t: Ticket) => (t.source === 'lecturer' ? setOpenId(t.id) : help.resolve(t, ''))
  const assign = (t: Ticket, who: string) => help.assign(t, who)

  return (
    <>
      <PageHead title="Maintenance" sub="Tickets are opened automatically when device health monitoring spots a problem, or by the ICT team. Click a ticket number to see the full details." />

      <div className="metrics">
        <Metric label="Devices monitored" value={total} foot="Paired in Campus setup" />
        <Metric label="Healthy devices" value={`${((healthy / Math.max(1, total)) * 100).toFixed(1)}`} unit="%" foot={`${healthy} reporting normally`} />
        <Metric label="Open tickets" value={openCount} foot={`${highOpen} high priority, ${fromLecturers} from lecturers`} />
        <Metric label="Average response" value="2.4" unit="h" foot="Sample service metric" />
      </div>

      <Panel title="Tickets" sub="Sample support tickets" bodyClass="">
        <div className="mg-filters">
          <div className="search-field">
            <Search size={16} />
            <input className="input sm" placeholder="Search tickets, rooms or devices" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tickets" />
          </div>
          <select className="select sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option>All statuses</option>
            <option>From lecturers</option>
            <option>Open</option>
            <option>Assigned</option>
            <option>Scheduled</option>
            <option>Resolved</option>
          </select>
        </div>
        {shown.length === 0 ? (
          <Empty icon={<Wrench size={28} />} title="No tickets match">
            Clear the search or choose another status.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Room</th>
                  <th>Device and issue</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned to</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((t) => (
                  <tr key={t.id} className={t.source === 'lecturer' && isOpen(t) ? 'tk-lecturer' : ''}>
                    <td>
                      <button className="ticket-link num" onClick={() => setOpenId(t.id)} aria-label={`Open ticket ${t.id}`}>
                        {t.id}
                      </button>
                    </td>
                    <td className="small" style={{ minWidth: 140 }}>
                      {t.room}
                      <div className="xs muted">Reported {t.reported}</div>
                    </td>
                    <td className="small" style={{ minWidth: 200 }}>
                      {t.device}
                      {t.source === 'lecturer' && (
                        <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                          <Badge tone="plum">
                            <GraduationCap size={12} /> From lecturer
                          </Badge>
                          {t.duringClass && isOpen(t) && <Badge tone="red">Class in progress</Badge>}
                          {t.confirmed === 'fixed' && <Badge tone="green">Lecturer confirmed</Badge>}
                        </div>
                      )}
                    </td>
                    <td>
                      <Badge tone={t.priority === 'Low' ? 'blue' : statusTone(t.priority)}>{t.priority}</Badge>
                    </td>
                    <td>
                      <Badge tone={statusTone(t.status)}>{t.status}</Badge>
                    </td>
                    <td>
                      <select className="select sm" style={{ minWidth: 150 }} value={t.assignee} disabled={t.status === 'Resolved'} aria-label={`Assign ${t.id}`} onChange={(e) => assign(t, e.target.value)}>
                        {technicians.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {t.status === 'Resolved' ? (
                        <span className="row xs" style={{ color: 'var(--green)', gap: 4 }}>
                          <CheckCircle2 size={14} /> Resolved
                        </span>
                      ) : (
                        <button className="btn xs secondary" onClick={() => resolve(t)}>
                          {t.source === 'lecturer' ? 'Handle' : 'Resolve'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {current && <TicketDialog key={current.id} t={current} onClose={() => setOpenId(null)} onResolve={(fix) => help.resolve(current, fix)} onAssign={(w) => assign(current, w)} onUpdate={(m) => help.sendUpdate(current, m)} />}
    </>
  )
}

function TicketDialog({ t, onClose, onResolve, onAssign, onUpdate }: { t: Ticket; onClose: () => void; onResolve: (fix: string) => void; onAssign: (who: string) => void; onUpdate: (msg: string) => void }) {
  const { state } = useDemo()
  const lec = t.source === 'lecturer'
  const [fix, setFix] = useState('')
  const [msg, setMsg] = useState('')
  const devs = state.devices.filter((x) => t.deviceIds?.includes(x.id))
  const d: TicketDetail = lec
    ? {
        raisedBy: `${t.raisedBy}, ${t.how === 'form' ? 'using Ask for help' : t.how === 'voice' ? 'a voice command didn’t run' : 'a room control didn’t respond'}`,
        deviceId: devs.length ? devs.map((x) => `${x.name} (${x.id})`).join(', ') : (t.category ?? 'Not a device'),
        impact: t.duringClass ? `Class in progress: ${t.classRef}.` : t.classRef ? `Next class in the room: ${t.classRef}.` : 'No class in the room right now.',
        description: t.note ? `“${t.note}”` : `${t.device}. The request was sent automatically with the room, class and device.`,
        signals: devs.length ? devs.map((x) => `${x.name}: ${x.status}, last seen ${x.lastSeen}`) : ['No device attached. Check with the lecturer if unclear.'],
        steps: lecturerSteps(t),
        history: t.history ?? [],
      }
    : (details[t.id] ?? fallback(t))
  const history = !lec && t.status === 'Resolved' && !d.history.some((h) => h.text.toLowerCase().includes('resolved')) ? [...d.history, { time: 'Today', text: 'Marked as resolved.' }] : d.history
  const done = t.status === 'Resolved'
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={`${t.id}: ${t.device}`}
      sub={`${t.room}, reported ${t.reported}`}
      foot={
        <>
          <button className="btn secondary" onClick={onClose}>
            Close
          </button>
          {!done && (
            <button
              className="btn success"
              disabled={lec && !fix.trim()}
              title={lec && !fix.trim() ? 'Write what was fixed first. The lecturer sees it.' : undefined}
              onClick={() => {
                onResolve(fix)
                if (!lec) onClose()
              }}
            >
              <CheckCircle2 size={15} /> Mark as resolved
            </button>
          )}
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <Badge tone={t.priority === 'Low' ? 'blue' : statusTone(t.priority)}>{t.priority} priority</Badge>
        <Badge tone={statusTone(t.status)}>{t.status}</Badge>
        {lec && (
          <Badge tone="plum">
            <GraduationCap size={12} /> From lecturer
          </Badge>
        )}
        {lec && t.duringClass && !done && <Badge tone="red">Class in progress</Badge>}
        {t.confirmed === 'fixed' && <Badge tone="green">Lecturer confirmed it works</Badge>}
        {t.confirmed === 'not-fixed' && !done && <Badge tone="amber">Reopened by lecturer</Badge>}
      </div>
      <h3 className="small strong" style={{ marginBottom: 6 }}>
        {lec ? 'What the lecturer reported' : 'What happened'}
      </h3>
      <p className="small" style={{ color: 'var(--text-2)', maxWidth: '72ch' }}>
        {d.description}
      </p>
      <div className="grid g-2 mt-2" style={{ gap: 18 }}>
        <dl className="kv">
          <dt>Room</dt>
          <dd>{t.room}</dd>
          <dt>{lec ? 'Device or issue' : 'Device'}</dt>
          <dd>{d.deviceId}</dd>
          <dt>Raised by</dt>
          <dd>{d.raisedBy}</dd>
          <dt>{lec ? 'Class' : 'Impact'}</dt>
          <dd>{d.impact}</dd>
        </dl>
        <div>
          <div className="field">
            <label htmlFor="tk-as">Assigned to</label>
            <select id="tk-as" className="select" value={t.assignee} disabled={done} onChange={(e) => onAssign(e.target.value)}>
              {technicians.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <h3 className="small strong" style={{ marginBottom: 6 }}>
            What the system saw
          </h3>
          <ul className="tk-signals">
            {d.signals.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <h3 className="small strong mt-2" style={{ marginBottom: 6 }}>
        Suggested next steps
      </h3>
      <ol className="tk-steps">
        {d.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      {lec && !done && (
        <div className="tk-reply mt-2">
          <div className="field" style={{ marginBottom: 10 }}>
            <label htmlFor="tk-msg">Send the lecturer an update</label>
            <div className="row" style={{ gap: 8 }}>
              <input id="tk-msg" className="input grow" placeholder="For example: Azlan is on the way, about 10 minutes" value={msg} onChange={(e) => setMsg(e.target.value)} />
              <button
                className="btn secondary"
                disabled={!msg.trim()}
                onClick={() => {
                  onUpdate(msg)
                  setMsg('')
                }}
              >
                <Send size={14} /> Send
              </button>
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              {['On the way, about 10 minutes', 'Use the wall remote for now', 'We’re moving your class to another room'].map((x) => (
                <button key={x} className="chip" onClick={() => setMsg(x)}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="tk-fix">What was fixed (the lecturer sees this)</label>
            <textarea id="tk-fix" className="input" rows={2} placeholder="For example: IR controller re-paired, AC tested from Smart rooms" value={fix} onChange={(e) => setFix(e.target.value)} />
          </div>
        </div>
      )}
      {lec && done && t.resolution && (
        <div className="att-banner ok mt-2">
          <CheckCircle2 size={18} />
          <div className="grow small">
            <strong>Fixed:</strong> {t.resolution}
          </div>
        </div>
      )}

      <h3 className="small strong mt-2" style={{ marginBottom: 8 }}>
        History
      </h3>
      <ol className="inc-timeline">
        {history.map((h, k) => (
          <li key={k}>
            <span className="num xs muted">{h.time}</span>
            <p className="small">{h.text}</p>
          </li>
        ))}
      </ol>
    </Modal>
  )
}
