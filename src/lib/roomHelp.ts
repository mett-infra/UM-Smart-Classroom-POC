import { personas, sessions, courseById } from '../data/mock'
import { buildings, type Device, type DeviceType, type Space } from '../data/smartcampus'
import type { Ticket } from '../data/types'
import { nowLabel, useDemo, type ClassRun, type Notice } from '../store/DemoStore'

/*
  The lecturer and management bridge.
  A lecturer's request (a room control that didn't respond, or "Ask operations for help") becomes a maintenance
  ticket with the room, class and device attached. Operations assign it, send updates and record the fix.
  The lecturer sees every step and confirms whether it works. Both sides get notifications.
*/

export const LECTURER = personas.lecturer.name

export const HELP_CATEGORIES = ['Air-conditioning', 'Lights', 'Fans', 'Projector', 'Display or smart board', 'Microphone or audio', 'Camera', 'Door access', 'Network or Wi-Fi', 'Cleaning or furniture', 'Something else'] as const

const typeLabel: Partial<Record<DeviceType, string>> = {
  'Air-conditioning': 'Air-con',
  Lights: 'Lights',
  Fan: 'Fans',
  Projector: 'Projector',
  'Interactive display': 'Front display',
  'Ceiling microphone': 'Ceiling microphone',
  'PTZ camera': 'Camera',
  'Door controller': 'Door',
}
export const deviceLabel = (t: DeviceType) => typeLabel[t] ?? t

export const roomLabel = (sp: Space) => `${sp.name}, ${buildings.find((b) => b.id === sp.buildingId)?.short ?? ''}`.replace(/, $/, '')

const describe = (s: (typeof sessions)[number]) => ({ session: s, now: s.status === 'live', ref: `${courseById(s.courseId)?.code} ${s.title}, ${s.start} to ${s.end}` })

/** The class in this room today: the one running now, otherwise the next one. */
export function classInRoom(sp: Space) {
  const list = sessions.filter((s) => s.room.split(',')[0].trim() === sp.name)
  const s = list.find((x) => x.status === 'live') ?? list.find((x) => x.status === 'upcoming') ?? list[list.length - 1]
  return s ? describe(s) : null
}

const nextId = (tickets: Ticket[]) => `SC-${Math.max(1042, ...tickets.map((t) => Number(t.id.replace(/\D/g, '')) || 0)) + 1}`

export const isOpen = (t: Ticket) => t.status !== 'Resolved'

/** Add a line to a class's activity, so the class page shows requests in the order they happened. */
const addActivity = (runs: Record<string, ClassRun>, sid: string | undefined, text: string) =>
  sid ? { ...runs, [sid]: { ...(runs[sid] ?? { activity: [] }), activity: [...(runs[sid]?.activity ?? []), { time: nowLabel(), text }] } } : runs
export const lecturerTickets = (tickets: Ticket[]) => tickets.filter((t) => t.source === 'lecturer')

export function useRoomHelp() {
  const { state, update, toast, log, audit } = useDemo()

  const notify = (n: Omit<Notice, 'id' | 'time'>) => ({ ...n, id: `nt${Date.now()}${Math.random().toString(36).slice(2, 6)}`, time: nowLabel() })

  /**
   * Raise a request from the lecturer. If the same room and device (or issue) already has an open request,
   * it is reported again on that request instead of opening a duplicate.
   */
  const raise = (o: { space: Space; devices?: Device[]; category: string; note?: string; how: Ticket['how']; duringClass?: boolean; sessionId?: string }) => {
    const known = o.sessionId ? sessions.find((x) => x.id === o.sessionId) : undefined
    const cls = known ? describe(known) : classInRoom(o.space)
    const during = o.duringClass ?? !!cls?.now
    const deviceIds = o.devices?.map((d) => d.id) ?? []
    const existing = state.tickets.find(
      (t) => t.source === 'lecturer' && isOpen(t) && t.spaceId === o.space.id && (deviceIds.length ? deviceIds.some((id) => t.deviceIds?.includes(id)) : t.category === o.category),
    )
    const time = nowLabel()
    const what = o.devices?.length ? `${o.devices.map((d) => deviceLabel(d.type)).join(', ')} not responding${o.how === 'voice' ? ' to a voice command' : ' to room controls'}` : `${o.category}${o.note ? `: ${o.note}` : ''}`
    if (existing) {
      update((s) => ({
        ...s,
        tickets: s.tickets.map((t) => (t.id === existing.id ? { ...t, priority: during ? 'High' : t.priority, history: [...(t.history ?? []), { time, who: 'lecturer', text: `Reported again: ${what}.` }] } : t)),
        notices: [notify({ role: 'management', title: `Still waiting: ${roomLabel(o.space)}`, body: `${LECTURER.split(' bin ')[0]} reported ${existing.id} again. ${what}.`, link: `/management/maintenance?open=${existing.id}` }), ...s.notices],
      }))
      toast(`Operations already have this as ${existing.id}. They’ve been reminded.`, 'info')
      return { id: existing.id, isNew: false }
    }
    const id = nextId(state.tickets)
    const t: Ticket = {
      id,
      room: roomLabel(o.space),
      device: what.length > 90 ? `${what.slice(0, 87)}…` : what,
      priority: during ? 'High' : 'Medium',
      status: 'Open',
      reported: `${time} today`,
      assignee: 'Unassigned',
      source: 'lecturer',
      raisedBy: LECTURER,
      how: o.how,
      spaceId: o.space.id,
      deviceIds,
      category: o.category,
      note: o.note,
      classRef: cls?.ref,
      sessionId: cls?.session.id,
      duringClass: during,
      history: [
        {
          time,
          who: 'lecturer',
          text: o.how === 'form' ? `Help requested by the lecturer${during ? ' during class' : ''}.` : `${what}. Request sent automatically.`,
        },
      ],
    }
    update((s) => ({
      ...s,
      tickets: [t, ...s.tickets],
      classRuns: addActivity(s.classRuns, cls?.session.id, `Lecturer asked for help: ${what} (${id}).`),
      notices: [
        notify({
          role: 'management',
          title: `Help needed in ${roomLabel(o.space)}`,
          body: `${LECTURER.split(' bin ')[0]}: ${what}${during && cls ? ` during ${cls.ref.split(',')[0]}, class in progress` : ''}.`,
          link: `/management/maintenance?open=${id}`,
        }),
        ...s.notices,
      ],
    }))
    log({ kind: 'ticket', text: `Lecturer asked for help in ${roomLabel(o.space)}`, sub: `${id}, ${what}` })
    audit({ area: o.devices?.length ? 'Devices' : 'Rooms', action: 'Help requested by lecturer', target: o.space.code, detail: `${id}: ${what}`, actor: LECTURER })
    return { id, isNew: true }
  }

  const patch = (id: string, fn: (t: Ticket) => Partial<Ticket>, notice?: Omit<Notice, 'id' | 'time'>) =>
    update((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)), notices: notice ? [notify(notice), ...s.notices] : s.notices }))

  const toLecturer = (t: Ticket, title: string, body: string): Omit<Notice, 'id' | 'time'> | undefined =>
    t.source === 'lecturer' ? { role: 'lecturer', title, body, link: `/lecturer/classes?tab=requests&request=${t.id}` } : undefined

  /** Operations assign a technician. */
  const assign = (t: Ticket, who: string) => {
    const time = nowLabel()
    patch(
      t.id,
      (x) => ({
        assignee: who,
        status: who === 'Unassigned' ? 'Open' : x.status === 'Open' ? 'Assigned' : x.status,
        history: x.source === 'lecturer' ? [...(x.history ?? []), { time, who: 'operations', text: who === 'Unassigned' ? 'Technician unassigned.' : `Assigned to ${who}.` }] : x.history,
      }),
      who === 'Unassigned' ? undefined : toLecturer(t, `${t.id}: ${who.split(' (')[0]} is on it`, `${t.device} in ${t.room}.`),
    )
    if (who !== 'Unassigned' && t.sessionId) update((s) => ({ ...s, classRuns: addActivity(s.classRuns, t.sessionId, `${t.id} assigned to ${who}.`) }))
    toast(who === 'Unassigned' ? `${t.id} is unassigned.` : `${t.id} assigned to ${who}.${t.source === 'lecturer' ? ' The lecturer has been told.' : ''}`)
  }

  /** Operations send the lecturer a short update, for example "On the way, about 10 minutes". */
  const sendUpdate = (t: Ticket, text: string) => {
    const msg = text.trim()
    if (!msg) return
    patch(t.id, (x) => ({ history: [...(x.history ?? []), { time: nowLabel(), who: 'operations', text: msg }] }), toLecturer(t, `Update on ${t.id}`, msg))
    toast('Update sent to the lecturer.')
  }

  /** Operations record what was fixed. The devices on the request report as online again. */
  const resolve = (t: Ticket, fix: string) => {
    const note = fix.trim()
    update((s) => ({
      ...s,
      tickets: s.tickets.map((x) =>
        x.id === t.id ? { ...x, status: 'Resolved', resolution: note || undefined, confirmed: undefined, history: [...(x.history ?? []), { time: nowLabel(), who: 'operations', text: note ? `Fixed: ${note}` : 'Marked as resolved.' }] } : x,
      ),
      classRuns: addActivity(s.classRuns, t.sessionId, `Operations fixed ${t.id}${note ? `: ${note}` : ''}.`),
      devices: t.deviceIds?.length ? s.devices.map((d) => (t.deviceIds!.includes(d.id) ? { ...d, status: 'Online', lastSeen: 'just now' } : d)) : s.devices,
      notices: t.source === 'lecturer' ? [notify({ role: 'lecturer', title: `Fixed: ${t.room}`, body: note || t.device, link: `/lecturer/classes?tab=requests&request=${t.id}` }), ...s.notices] : s.notices,
    }))
    log({ kind: 'ticket', text: `Ticket ${t.id} resolved`, sub: t.room })
    toast(`${t.id} resolved.${t.source === 'lecturer' ? ' The lecturer can now confirm it works.' : ''}`)
  }

  /** The lecturer confirms the fix, or says it still doesn't work (which reopens the request). */
  const confirm = (t: Ticket, works: boolean) => {
    const time = nowLabel()
    update((s) => ({
      ...s,
      tickets: s.tickets.map((x) =>
        x.id === t.id
          ? works
            ? { ...x, confirmed: 'fixed', history: [...(x.history ?? []), { time, who: 'lecturer', text: 'Lecturer confirmed it works.' }] }
            : { ...x, status: x.assignee === 'Unassigned' ? 'Open' : 'Assigned', priority: 'High', confirmed: 'not-fixed', history: [...(x.history ?? []), { time, who: 'lecturer', text: 'Lecturer says it still isn’t working. Reopened.' }] }
          : x,
      ),
      devices: !works && t.deviceIds?.length ? s.devices.map((d) => (t.deviceIds!.includes(d.id) ? { ...d, status: 'Offline', lastSeen: 'just now' } : d)) : s.devices,
      notices: [
        notify({
          role: 'management',
          title: works ? `${t.id} confirmed fixed` : `${t.id} reopened`,
          body: works ? `${LECTURER.split(' bin ')[0]} confirmed ${t.room} is working.` : `${LECTURER.split(' bin ')[0]} says ${t.device.toLowerCase()} in ${t.room} still isn’t working.`,
          link: `/management/maintenance?open=${t.id}`,
        }),
        ...s.notices,
      ],
    }))
    toast(works ? 'Thanks. Operations can see it’s confirmed.' : `${t.id} reopened and sent back to operations as high priority.`, works ? 'ok' : 'warn')
  }

  return { raise, assign, sendUpdate, resolve, confirm }
}
