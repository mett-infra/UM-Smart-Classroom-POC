import { courseById, lecturerCourseIds, personas, sessions } from '../data/mock'
import type { Course, LiveSession, Ticket } from '../data/types'
import type { Device, Space } from '../data/smartcampus'
import { isSwitch, sceneStates } from '../pages/management/roomControl'
import { nowLabel, useDemo, type ClassRun, type Notice } from '../store/DemoStore'
import { deviceLabel, isOpen, roomLabel } from './roomHelp'

/*
  The class journey shared by the lecturer and operations, for each of today's classes:
  1 Faculty schedule (from the university timetable) -> 2 Room checks -> 3 Teaching -> 4 Finish and room handover -> 5 Completed.
  Readiness is worked out from the real room state in the demo: devices, door and open help requests.
*/

export type Step = 'schedule' | 'checks' | 'teaching' | 'handover' | 'completed'
export const STEPS: { id: Step; label: string }[] = [
  { id: 'schedule', label: 'Faculty schedule' },
  { id: 'checks', label: 'Room checks' },
  { id: 'teaching', label: 'Teaching' },
  { id: 'handover', label: 'Finish and room handover' },
  { id: 'completed', label: 'Completed' },
]

export interface TodayClass {
  session: LiveSession
  course: Course
  space: Space | null // null for online classes
  hybrid: boolean
  access: { from: string; to: string }
  prepAt: string
  nextInRoom?: LiveSession
}

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export function todayClasses(spaces: Space[], role: 'lecturer' | 'management'): TodayClass[] {
  const list = role === 'lecturer' ? sessions.filter((s) => lecturerCourseIds.includes(s.courseId)) : sessions
  return list
    .map((s) => {
      const name = s.room.split(',')[0].trim()
      const space = s.mode === 'Online' ? null : (spaces.find((x) => x.kind === 'sub' && x.name === name) ?? null)
      const nextInRoom = space ? sessions.filter((x) => x.room.split(',')[0].trim() === name && toMin(x.start) >= toMin(s.end)).sort((a, b) => toMin(a.start) - toMin(b.start))[0] : undefined
      return {
        session: s,
        course: courseById(s.courseId)!,
        space,
        hybrid: s.mode === 'Hybrid',
        access: { from: hhmm(toMin(s.start) - 10), to: hhmm(toMin(s.end) + 5) },
        prepAt: hhmm(toMin(s.start) - 15),
        nextInRoom,
      }
    })
    .sort((a, b) => toMin(a.session.start) - toMin(b.session.start))
}

export const emptyRun = (): ClassRun => ({ activity: [] })

/** Where the class is in its journey. Classes already running or over in the demo story start further along. */
export function stepOf(c: TodayClass, run?: ClassRun): Step {
  if (run?.handover) return 'completed'
  if (run?.finished) return c.space ? 'handover' : 'completed'
  if (run?.started) return 'teaching'
  if (c.session.status === 'ended') return 'completed'
  if (c.session.status === 'live') return 'teaching'
  return 'checks'
}

export interface Check {
  id: string
  label: string
  detail: string
  ok: boolean
  ticket?: Ticket
}

export const isPrepared = (c: TodayClass, run?: ClassRun) => !!run?.prepared || c.session.status !== 'upcoming'

/** Room readiness for a class, from the devices, door and open requests in the demo. */
export function checksOf(c: TodayClass, devices: Device[], tickets: Ticket[], doorOverrides: Record<string, { locked: boolean }>, run?: ClassRun): Check[] {
  if (!c.space) return []
  const sp = c.space
  const inRoom = devices.filter((d) => d.spaceId === sp.id)
  const ticketFor = (ids: string[]) => tickets.find((t) => isOpen(t) && t.spaceId === sp.id && ids.some((id) => t.deviceIds?.includes(id)))
  const controller = inRoom.find((d) => d.type === 'Room controller')
  const switches = inRoom.filter((d) => isSwitch(d.type))
  const down = switches.filter((d) => d.status === 'Offline')
  const prepared = isPrepared(c, run)
  const locked = sp.doorId ? doorOverrides[sp.doorId]?.locked : false
  const list: Check[] = [
    { id: 'room', label: 'Room available', detail: sp.state === 'Operational' ? `${roomLabel(sp)}, ${sp.capacity} seats` : `${roomLabel(sp)} is ${sp.state.toLowerCase()}`, ok: sp.state === 'Operational' },
    {
      id: 'controller',
      label: 'Room controller connected',
      detail: !controller ? 'No room controller paired' : controller.status === 'Online' ? `Reporting normally, last seen ${controller.lastSeen}` : `${controller.status}, last seen ${controller.lastSeen}`,
      ok: controller?.status === 'Online',
    },
    {
      id: 'equipment',
      label: 'Equipment ready',
      detail: down.length
        ? `${down.map((d) => deviceLabel(d.type)).join(', ')} not responding`
        : prepared
          ? `Lights, air-con and teaching equipment switched on (${switches.length} devices)`
          : `Operations switch the room on at ${c.prepAt}`,
      ok: prepared && down.length === 0,
      ticket: down.length ? ticketFor(down.map((d) => d.id)) : undefined,
    },
    { id: 'access', label: 'Door open for the class', detail: locked ? 'Locked by operations. Ask for help if you need access.' : `Unlocked ${c.access.from} to ${c.access.to}`, ok: !locked },
  ]
  // Help requests typed by the lecturer (not tied to a device) also hold up the room
  tickets
    .filter((t) => t.source === 'lecturer' && isOpen(t) && t.spaceId === sp.id && !t.deviceIds?.length)
    .forEach((t) => list.push({ id: `req-${t.id}`, label: 'Open help request', detail: t.device, ok: false, ticket: t }))
  if (c.hybrid) {
    const av = inRoom.filter((d) => d.type === 'PTZ camera' || d.type === 'Ceiling microphone')
    const avDown = av.filter((d) => d.status === 'Offline')
    list.push({
      id: 'hybrid',
      label: 'Camera and microphone for online students',
      detail: av.length === 0 ? 'No room camera or microphone paired' : avDown.length ? `${avDown.map((d) => deviceLabel(d.type)).join(', ')} not responding` : 'Room camera and ceiling microphone online',
      ok: av.length > 0 && avDown.length === 0,
      ticket: avDown.length ? ticketFor(avDown.map((d) => d.id)) : undefined,
    })
  }
  return list
}

export function useClassJourney() {
  const { state, update, log, audit, toast } = useDemo()

  const note = (n: Omit<Notice, 'id' | 'time'>): Notice => ({ ...n, id: `nt${Date.now()}${Math.random().toString(36).slice(2, 6)}`, time: nowLabel() })
  const change = (c: TodayClass, fn: (r: ClassRun) => Partial<ClassRun>, text: string, notices: Notice[] = [], extra?: (s: typeof state) => Partial<typeof state>) =>
    update((s) => {
      const cur = s.classRuns[c.session.id] ?? emptyRun()
      return {
        ...s,
        ...(extra ? extra(s) : {}),
        classRuns: { ...s.classRuns, [c.session.id]: { ...cur, ...fn(cur), activity: [...cur.activity, { time: nowLabel(), text }] } },
        notices: [...notices, ...s.notices],
      }
    })
  const ref = (c: TodayClass) => `${c.course.code} at ${c.session.start}`

  /** Operations switch on the room for the class. Devices that don't respond are skipped and listed. */
  const prepare = (c: TodayClass) => {
    if (!c.space) return
    const devices = state.devices.filter((d) => d.spaceId === c.space!.id)
    const { next, live, skipped } = sceneStates(devices, state.deviceState, 'on')
    const down = devices.filter((d) => isSwitch(d.type) && d.status === 'Offline').map((d) => deviceLabel(d.type))
    const text = `Operations prepared ${c.space.name}: ${live} devices on${skipped ? `, ${down.join(', ')} not responding` : ''}.`
    change(c, () => ({ prepared: nowLabel() }), text, [note({ role: 'lecturer', title: `${c.space.name} is ready for ${ref(c)}`, body: skipped ? `${down.join(', ')} not responding. Operations are on it.` : 'Lights, air-con and teaching equipment are on.', link: `/lecturer/classes/${c.session.id}` })], (s) => ({
      deviceState: { ...s.deviceState, ...next },
    }))
    audit({ area: 'Rooms', action: 'Prepared room for class', target: c.space.code, detail: text })
    toast(skipped ? `${c.space.name} prepared. ${down.join(', ')} didn’t respond.` : `${c.space.name} prepared for ${ref(c)}.`, skipped ? 'warn' : 'ok')
  }

  const start = (c: TodayClass) => {
    change(c, () => ({ started: nowLabel() }), 'Lecturer started teaching. Attendance is unchanged: it comes from face recognition or manual marking.')
    log({ kind: 'live', text: `${c.course.code} teaching started`, sub: c.space ? roomLabel(c.space) : 'Online' })
    toast('Class started.')
  }

  const finish = (c: TodayClass) => {
    change(
      c,
      () => ({ finished: nowLabel() }),
      c.space ? 'Lecturer finished teaching. Operations will hand the room over.' : 'Lecturer finished teaching. Online class, so there is no room to hand over.',
      c.space ? [note({ role: 'management', title: `${ref(c)} finished in ${c.space.name}`, body: c.nextInRoom ? `Next class in the room at ${c.nextInRoom.start}. Keep it ready.` : 'Last class in the room today. Check it’s empty, then switch it off.', link: `/management/classes/${c.session.id}` })] : [],
    )
    toast(c.space ? 'Teaching finished. Operations have been told to hand the room over.' : 'Teaching finished.')
  }

  /** Operations hand the room over: keep it on for the next class, or check it's empty and switch it off. */
  const handover = (c: TodayClass) => {
    if (!c.space) return
    if (c.nextInRoom) {
      const n = courseById(c.nextInRoom.courseId)
      const detail = `Room kept on for ${n?.code} at ${c.nextInRoom.start}.`
      change(c, () => ({ handover: { at: nowLabel(), kind: 'kept', detail } }), detail)
      toast(detail)
      return
    }
    const devices = state.devices.filter((d) => d.spaceId === c.space!.id)
    const { next, live, skipped } = sceneStates(devices, state.deviceState, 'off')
    const counter = devices.find((d) => d.type === 'People counter' || d.type === 'Motion sensor')
    const detail = `Room checked empty (${counter ? `${counter.type.toLowerCase()} reads 0 at ${nowLabel()}` : 'checked on site'}). ${live} devices switched off${skipped ? `, ${skipped} not responding skipped` : ''}. Door and sensors unchanged.`
    change(c, () => ({ handover: { at: nowLabel(), kind: 'shutdown', detail } }), detail, [], (s) => ({ deviceState: { ...s.deviceState, ...next } }))
    audit({ area: 'Automation', action: 'Room switched off after class', target: c.space.code, detail })
    toast(`${c.space.name} checked empty and switched off.`)
  }

  return { prepare, start, finish, handover }
}

export const lecturerName = personas.lecturer.name
