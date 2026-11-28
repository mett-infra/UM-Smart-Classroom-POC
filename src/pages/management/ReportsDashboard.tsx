import { Area, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar as RBar } from 'recharts'
import { FileSpreadsheet } from 'lucide-react'
import { Metric, Panel } from '../../components/ui'
import { axisProps, chartColors, gridProps, HBars, Legend, tooltipProps } from '../../components/charts'
import { faculties, hourlyLoad, weeklyTrend } from '../../data/mock'
import { useDemo } from '../../store/DemoStore'
import { downloadCsv } from './csv'

/* Reports, Dashboard tab: the campus-wide trends (moved here from Overview, which now shows today's operations only). */

export function ReportsDashboard() {
  const { state, toast } = useDemo()
  const liveNow = faculties.reduce((s, f) => s + f.liveNow, 0)
  const totalStudents = faculties.reduce((s, f) => s + f.students, 0)
  const avgAttendance = Math.round(faculties.reduce((s, f) => s + f.attendance * f.students, 0) / totalStudents)
  const avgCompletion = Math.round(faculties.reduce((s, f) => s + f.completion * f.students, 0) / totalStudents)
  const subRooms = state.spaces.filter((r) => r.kind === 'sub' && r.state !== 'Deactivated')
  const available = subRooms.filter((r) => r.state === 'Operational').length
  const roomPct = Math.round((available / Math.max(1, subRooms.length)) * 100)

  const exportCsv = () => {
    downloadCsv('um-dashboard-week7-sample.csv', [
      ['Faculty', 'Students', 'Lecturers', 'Courses', 'Attendance %', 'Completion %', 'Live now', 'Room utilisation %'],
      ...faculties.map((f) => [f.name, f.students, f.lecturers, f.courses, f.attendance, f.completion, f.liveNow, f.utilisation]),
    ])
    toast('Dashboard figures exported as CSV with sample data.')
  }

  return (
    <>
      <div className="row between wrap" style={{ gap: 10, marginBottom: 14 }}>
        <p className="small muted" style={{ margin: 0 }}>
          Teaching week 7, all faculties. Sample data.
        </p>
        <button className="btn sm secondary" onClick={exportCsv}>
          <FileSpreadsheet size={15} /> Export CSV
        </button>
      </div>

      <div className="metrics m-5">
        <Metric label="Students active today" value="18,642" foot={<><span className="delta-up">+4.1%</span> on last Wednesday</>} />
        <Metric label="Live sessions now" value={liveNow} foot="Across 8 faculties" />
        <Metric label="Average attendance" value={avgAttendance} unit="%" foot={<><span className="delta-down">-1 pt</span> on week 6</>} />
        <Metric label="Course completion" value={avgCompletion} unit="%" foot="Semester to date" />
        <Metric label="Smart rooms available" value={roomPct} unit="%" foot={`${available} of ${subRooms.length} rooms operational`} />
      </div>

      <div className="grid g-main-side">
        <div className="stack">
          <Panel title="Platform usage today" sub="Live sessions and signed-in users by hour" action={<Legend items={[{ label: 'Live sessions', color: chartColors.primary }, { label: 'Users', color: chartColors.gold }]} />}>
            <div className="chart-box">
              <ResponsiveContainer>
                <ComposedChart data={hourlyLoad} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="usersFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartColors.gold} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={chartColors.gold} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="hour" {...axisProps} tickFormatter={(h) => `${h}:00`} />
                  <YAxis yAxisId="s" {...axisProps} />
                  <YAxis yAxisId="u" orientation="right" {...axisProps} tickFormatter={(v) => `${v / 1000}k`} />
                  <Tooltip {...tooltipProps} labelFormatter={(h) => `${h}:00`} />
                  <Area yAxisId="u" type="monotone" dataKey="users" name="Users" stroke={chartColors.gold} strokeWidth={2} fill="url(#usersFill)" />
                  <RBar yAxisId="s" dataKey="sessions" name="Live sessions" fill={chartColors.primary} radius={[4, 4, 0, 0]} barSize={18} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Attendance and engagement" sub="Weeks 1 to 7" action={<Legend items={[{ label: 'Attendance %', color: chartColors.primary }, { label: 'Engagement score', color: chartColors.teal }]} />}>
            <div className="chart-box" style={{ height: 230 }}>
              <ResponsiveContainer>
                <LineChart data={weeklyTrend} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="week" {...axisProps} />
                  <YAxis domain={[60, 100]} {...axisProps} />
                  <Tooltip {...tooltipProps} />
                  <Line type="monotone" dataKey="attendance" name="Attendance %" stroke={chartColors.primary} strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="engagement" name="Engagement score" stroke={chartColors.teal} strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
        <Panel title="Attendance by faculty" sub="Teaching week 7">
          <HBars rows={[...faculties].sort((a, b) => b.attendance - a.attendance).map((f) => ({ label: f.short, value: f.attendance, color: f.attendance < 82 ? chartColors.gold : chartColors.primary }))} />
        </Panel>
      </div>

      <Panel title="Faculties at a glance" sub="Teaching week 7" bodyClass="panel-body tight" className="mt-2">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Faculty</th>
                <th className="num">Students</th>
                <th className="num">Lecturers</th>
                <th className="num">Live now</th>
                <th className="num">Attendance</th>
                <th className="num">Completion</th>
                <th className="num">Room use</th>
              </tr>
            </thead>
            <tbody>
              {faculties.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.short}</strong>
                  </td>
                  <td className="num">{f.students.toLocaleString()}</td>
                  <td className="num">{f.lecturers}</td>
                  <td className="num">{f.liveNow}</td>
                  <td className="num">{f.attendance}%</td>
                  <td className="num">{f.completion}%</td>
                  <td className="num">{f.utilisation}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}
