"use client";

import { Workspace, useExplorer } from "@/components/organization/Workspace";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isAxiosError } from "axios";
import {
  ArrowRight,
  ClipboardCheck,
  Users,
  Building2,
  Layers3,
  AlertTriangle,
  CalendarClock,
  BarChart3,
} from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  CollegeAssessment,
  CollegeAssessmentResult,
  CollegeBatch,
  CollegeDashboardData,
  CollegeDepartment,
  CollegeStudent,
  organizationDashboardService,
} from "@/services/organization-dashboard.service";

const inputClass =
  "h-11 w-full rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15";
const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-strong)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.response?.status === 403)
      return "College access is required for this workspace.";
  }
  return error instanceof Error
    ? error.message
    : "The college workspace could not be loaded.";
}

function Metric({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  note?: string;
  icon: typeof Users;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-panel)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <Icon className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
      </div>
      <p className="mt-3 text-2xl sm:text-3xl font-black tabular-nums text-white tracking-tight">
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-slate-400">{note}</p>}
    </section>
  );
}

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-3xl border border-white/[0.08] bg-[#0a0f1d] p-5 sm:p-6 shadow-2xl shadow-black/40">
      <div className="mb-5 border-b border-white/[0.06] pb-3">
        <h2 className="text-base font-bold text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-sm text-slate-400">
      {children}
    </p>
  );
}

function CollegeDashboardPageContent() {
  const searchParams = useSearchParams();
  const requestedView = searchParams.get("view") || "overview";
  const view = [
    "overview",
    "students",
    "departments",
    "batches",
    "assessments",
    "results",
    "analytics",
  ].includes(requestedView)
    ? requestedView
    : "overview";
  const [dashboard, setDashboard] = useState<CollegeDashboardData | null>(null);
  const [students, setStudents] = useState<CollegeStudent[]>([]);
  const [departments, setDepartments] = useState<CollegeDepartment[]>([]);
  const [batches, setBatches] = useState<CollegeBatch[]>([]);
  const [assessments, setAssessments] = useState<CollegeAssessment[]>([]);
  const [results, setResults] = useState<CollegeAssessmentResult[]>([]);
  const [assessmentId, setAssessmentId] = useState(
    searchParams.get("assessment") || "",
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const summary =
          await organizationDashboardService.getCollegeDashboard();
        if (!active) return;
        setDashboard(summary);

        if (view === "students") {
          const [studentRows, departmentRows, batchRows] = await Promise.all([
            organizationDashboardService.getCollegeStudents(),
            organizationDashboardService.getDepartments(),
            organizationDashboardService.getBatches(),
          ]);
          if (active) {
            setStudents(studentRows);
            setDepartments(departmentRows);
            setBatches(batchRows);
          }
        }
        if (view === "departments")
          setDepartments(await organizationDashboardService.getDepartments());
        if (view === "batches") {
          const [departmentRows, batchRows] = await Promise.all([
            organizationDashboardService.getDepartments(),
            organizationDashboardService.getBatches(),
          ]);
          if (active) {
            setDepartments(departmentRows);
            setBatches(batchRows);
          }
        }
        if (view === "assessments" || view === "results") {
          const [assessmentRows, departmentRows, batchRows] = await Promise.all(
            [
              organizationDashboardService.getCollegeAssessments(),
              organizationDashboardService.getDepartments(),
              organizationDashboardService.getBatches(),
            ],
          );
          if (!active) return;
          setAssessments(assessmentRows);
          setDepartments(departmentRows);
          setBatches(batchRows);
          if (view === "results" && assessmentId) {
            const rows =
              await organizationDashboardService.getAssessmentResults(
                Number(assessmentId),
              );
            if (active) setResults(rows);
          }
        }
      } catch (loadError) {
        if (active) {
          setDashboard(null);
          setError(errorMessage(loadError));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [view, refreshVersion, assessmentId]);

  async function submitAction(
    event: FormEvent<HTMLFormElement>,
    action: (form: FormData) => Promise<unknown>,
    successText: string,
  ) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const data = new FormData(formElement);
      const batch = batches.find((b) => b.id === Number(data.get("batch_id")));
      if (
        batch?.department_id &&
        data.get("department_id") &&
        batch.department_id !== Number(data.get("department_id"))
      )
        throw new Error("Choose a batch belonging to this department.");
      await action(data);
      formElement.reset();
      setRefreshVersion((version) => version + 1);
      setNotice(successText);
    } catch (actionError) {
      setError(errorMessage(actionError));
    } finally {
      setSubmitting(false);
    }
  }

  const headings: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: dashboard?.college_name || "College overview",
      subtitle:
        "Manage student outcomes, assessment activity, and departmental performance.",
    },
    analytics: {
      title: "Skill analytics",
      subtitle:
        "Performance metrics calculated from this college's persisted assessments and roster.",
    },
    students: {
      title: "Students",
      subtitle: "Roster and enrollment for your college.",
    },
    departments: {
      title: "Departments",
      subtitle: "Organize students and assessment cohorts.",
    },
    batches: {
      title: "Batches",
      subtitle: "Manage graduating cohorts within your departments.",
    },
    assessments: {
      title: "Assessments",
      subtitle: "Create assessments and assign them to a department or batch.",
    },
    results: {
      title: "Assessment results",
      subtitle: "View ranked results for assessments owned by your college.",
    },
  };
  const comparison = useExplorer(
    dashboard?.department_analytics ?? [],
    "Compare departments",
    (d) => d.department_name,
    { Roster: (d) => (d.total_students ? "Enrolled" : "Empty") },
  );
  const roster = useExplorer(
    students,
    "Name, email or roll number",
    (s) => [s.full_name, s.email, s.roll_number, s.username].join(" "),
    {
      Department: (s) => s.department_name,
      Batch: (s) => s.batch_name,
      Enrollment: (s) =>
        s.department_name && s.batch_name && s.roll_number
          ? "Complete"
          : "Missing details",
    },
  );
  const scores = useExplorer(
    results,
    "Student name or email",
    (s) => s.student_name + " " + s.student_email,
    { Outcome: (s) => (s.is_passed ? "Passed" : "Needs review") },
  );
  const exams = useExplorer(assessments, "Assessment title", (a) => a.title, {
    Status: (a) => a.status,
  });

  return (
    <DashboardLayout>
      <main className="orgSpace college space-y-6 pb-8">
        <Workspace role="college" view={view} pages={headings}>
          <div className="flex flex-wrap gap-2">
            <a className={buttonClass} href="/college/dashboard?view=students">
              Manage roster <ArrowRight size={15} />
            </a>
            <a
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-cyan-400/40"
              href="/college/dashboard?view=assessments"
            >
              Create assessment
            </a>
          </div>
        </Workspace>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-200"
          >
            {error}{" "}
            {!dashboard && (
              <button
                className="underline"
                onClick={() => setRefreshVersion((v) => v + 1)}
              >
                Retry
              </button>
            )}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-sm text-emerald-200"
          >
            {notice}
          </div>
        )}
        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1020] px-5 py-12 text-center text-sm text-slate-400">
            Loading college data…
          </div>
        ) : !dashboard ? (
          error ? null : (
            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/5 px-5 py-8 text-sm text-amber-100">
              College dashboard data is unavailable.
            </div>
          )
        ) : (
          <>
            {(view === "overview" || view === "analytics") && (
              <>
                <div className="orgMetrics grid gap-3 grid-cols-2 xl:grid-cols-4">
                  <Metric
                    label="Total students"
                    value={dashboard.total_students}
                    icon={Users}
                  />
                  <Metric
                    label="Active students"
                    value={dashboard.active_students}
                    note="Based on active student accounts"
                    icon={Users}
                  />
                  <Metric
                    label="Departments"
                    value={dashboard.total_departments}
                    icon={Building2}
                  />
                  <Metric
                    label="Batches"
                    value={dashboard.total_batches}
                    icon={Layers3}
                  />
                  <Metric
                    label="Assessment participation"
                    value={`${dashboard.assessment_participation_rate}%`}
                    note="Unique students with a submission"
                    icon={ClipboardCheck}
                  />
                  <Metric
                    label="Average performance"
                    value={`${dashboard.average_performance_score}%`}
                    icon={BarChart3}
                  />
                  <Metric
                    label="Pass rate"
                    value={`${dashboard.pass_rate}%`}
                    icon={ClipboardCheck}
                  />
                  <Metric
                    label="Upcoming assessments"
                    value={dashboard.upcoming_assessments}
                    icon={CalendarClock}
                  />
                </div>

                <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
                  <Panel
                    title="Department performance"
                    subtitle="Real assessment outcomes grouped by department."
                  >
                    {view === "analytics" && comparison.controls}
                    {comparison.rows.length === 0 ? (
                      <EmptyState>
                        No department data is available yet.
                      </EmptyState>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] text-left text-sm">
                          <thead className="text-xs uppercase text-slate-500">
                            <tr>
                              <th className="pb-3 pr-4">Department</th>
                              <th className="pb-3 pr-4">Students</th>
                              <th className="pb-3 pr-4">Average</th>
                              <th className="pb-3">Pass rate</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {comparison.rows.map((department) => (
                              <tr key={department.department_name}>
                                <td
                                  data-label="Department"
                                  className="py-3 pr-4 font-medium text-white"
                                >
                                  {department.department_name}
                                </td>
                                <td
                                  data-label="Students"
                                  className="py-3 pr-4 tabular-nums text-slate-300"
                                >
                                  {department.total_students}
                                </td>
                                <td
                                  data-label="Average"
                                  className="py-3 pr-4 tabular-nums text-slate-300"
                                >
                                  {department.avg_performance}%
                                </td>
                                <td
                                  data-label="Pass rate"
                                  className="py-3 tabular-nums text-slate-300"
                                >
                                  {department.pass_rate}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Panel>
                  <Panel
                    title="Student attention"
                    subtitle="Students without a recorded assessment submission."
                  >
                    <div className="flex items-center gap-3">
                      <AlertTriangle
                        className="h-5 w-5 text-amber-300"
                        aria-hidden="true"
                      />
                      <span className="text-3xl font-semibold tabular-nums text-white">
                        {dashboard.students_needing_attention}
                      </span>
                      <span className="text-sm text-slate-400">students</span>
                    </div>
                    <a
                      className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-white"
                      href="/college/dashboard?view=students"
                    >
                      Open roster <ArrowRight size={14} />
                    </a>
                  </Panel>
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel
                    title="Skill distribution"
                    subtitle="Only populated when assessment results include skill-level evidence."
                  >
                    {dashboard.skill_distribution.length === 0 ? (
                      <EmptyState>
                        No skill-level distribution is provided by the current
                        college assessment API.
                      </EmptyState>
                    ) : (
                      <div className="space-y-4">
                        {dashboard.skill_distribution.map((skill) => (
                          <div key={skill.skill}>
                            <div className="mb-1 flex justify-between text-sm">
                              <span className="text-slate-200">
                                {skill.skill}
                              </span>
                              <span className="tabular-nums text-slate-400">
                                {skill.average_score}%
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
                                style={{
                                  width: `${Math.max(0, Math.min(100, skill.average_score))}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                  <Panel
                    title="Placement checklist"
                    subtitle="Next steps for your placement cell"
                  >
                    {[
                      [
                        "Review enrollment",
                        dashboard.total_students,
                        "students",
                        "students",
                      ],
                      [
                        "Organize cohorts",
                        dashboard.total_batches,
                        "batches",
                        "batches",
                      ],
                      [
                        "Plan the next assessment",
                        dashboard.upcoming_assessments,
                        "upcoming",
                        "assessments",
                      ],
                      [
                        "Review participation",
                        dashboard.students_needing_attention,
                        "without submissions",
                        "results",
                      ],
                    ].map(([title, count, unit, target]) => (
                      <a
                        key={title}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-[var(--border-default)]"
                        href={"/college/dashboard?view=" + target}
                      >
                        <strong>{title}</strong>
                        <span>
                          {count} {unit} →
                        </span>
                      </a>
                    ))}
                  </Panel>
                </div>
              </>
            )}

            {view === "students" && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
                <Panel title={`Student roster · ${students.length}`}>
                  {roster.controls}
                  {roster.rows.length === 0 ? (
                    <EmptyState>No matching students.</EmptyState>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left text-sm">
                        <thead className="text-xs uppercase text-slate-500">
                          <tr>
                            <th className="pb-3 pr-4">Student</th>
                            <th className="pb-3 pr-4">Email</th>
                            <th className="pb-3 pr-4">Department</th>
                            <th className="pb-3 pr-4">Batch</th>
                            <th className="pb-3">Roll no.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {roster.rows.map((student) => (
                            <tr key={student.id}>
                              <td
                                data-label="Student"
                                className="py-3 pr-4 font-medium text-white"
                              >
                                {student.full_name}
                              </td>
                              <td
                                data-label="Email"
                                className="py-3 pr-4 text-slate-300"
                              >
                                {student.email}
                              </td>
                              <td
                                data-label="Department"
                                className="py-3 pr-4 text-slate-300"
                              >
                                {student.department_name || "—"}
                              </td>
                              <td
                                data-label="Batch"
                                className="py-3 pr-4 text-slate-300"
                              >
                                {student.batch_name || "—"}
                              </td>
                              <td
                                data-label="Roll no."
                                className="py-3 text-slate-300"
                              >
                                {student.roll_number || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
                <Panel
                  title="Add an existing student"
                  subtitle="The student must already have a Qubira account."
                >
                  <form
                    className="space-y-3"
                    onSubmit={(event) =>
                      void submitAction(
                        event,
                        async (form) =>
                          organizationDashboardService.addCollegeStudent({
                            user_email_or_username: String(
                              form.get("student") || "",
                            ),
                            department_id: form.get("department_id")
                              ? Number(form.get("department_id"))
                              : undefined,
                            batch_id: form.get("batch_id")
                              ? Number(form.get("batch_id"))
                              : undefined,
                            roll_number: String(form.get("roll_number") || ""),
                          }),
                        "Student linked to the college.",
                      )
                    }
                  >
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="student-account"
                    >
                      Student email or username
                    </label>
                    <input
                      id="student-account"
                      name="student"
                      required
                      className={inputClass}
                      placeholder="student@college.edu"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="student-department"
                    >
                      Department
                    </label>
                    <select
                      id="student-department"
                      name="department_id"
                      className={inputClass}
                    >
                      <option value="">No department</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="student-batch"
                    >
                      Batch
                    </label>
                    <select
                      id="student-batch"
                      name="batch_id"
                      className={inputClass}
                    >
                      <option value="">No batch</option>
                      {batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.name}
                        </option>
                      ))}
                    </select>
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="student-roll"
                    >
                      Roll number
                    </label>
                    <input
                      id="student-roll"
                      name="roll_number"
                      className={inputClass}
                      placeholder="Optional"
                    />
                    <button className={buttonClass} disabled={submitting}>
                      {submitting ? "Adding…" : "Add student"}
                    </button>
                  </form>
                </Panel>
              </div>
            )}

            {view === "departments" && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
                <Panel title={`Departments · ${departments.length}`}>
                  {departments.length === 0 ? (
                    <EmptyState>No departments have been created.</EmptyState>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {departments.map((department) => (
                        <div
                          key={department.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                          <div>
                            <p className="font-medium text-white">
                              {department.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              Code {department.code}
                              {department.head_name
                                ? ` · ${department.head_name}`
                                : ""}
                            </p>
                          </div>
                          <span className="text-xs text-slate-500">
                            {dashboard.department_analytics.find(
                              (item) =>
                                item.department_name === department.name,
                            )?.total_students ?? 0}{" "}
                            students
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel title="Create department">
                  <form
                    className="space-y-3"
                    onSubmit={(event) =>
                      void submitAction(
                        event,
                        (form) =>
                          organizationDashboardService.createDepartment({
                            name: String(form.get("name") || ""),
                            code: String(form.get("code") || ""),
                            head_name: String(form.get("head_name") || ""),
                          }),
                        "Department created.",
                      )
                    }
                  >
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="department-name"
                    >
                      Name
                    </label>
                    <input
                      id="department-name"
                      name="name"
                      required
                      className={inputClass}
                      placeholder="Computer Science"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="department-code"
                    >
                      Code
                    </label>
                    <input
                      id="department-code"
                      name="code"
                      required
                      className={inputClass}
                      placeholder="CSE"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="department-head"
                    >
                      Department head
                    </label>
                    <input
                      id="department-head"
                      name="head_name"
                      className={inputClass}
                      placeholder="Optional"
                    />
                    <button className={buttonClass} disabled={submitting}>
                      {submitting ? "Creating…" : "Create department"}
                    </button>
                  </form>
                </Panel>
              </div>
            )}

            {view === "batches" && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
                <Panel title={`Batches · ${batches.length}`}>
                  {batches.length === 0 ? (
                    <EmptyState>No batches have been created.</EmptyState>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[420px] text-left text-sm">
                        <thead className="text-xs uppercase text-slate-500">
                          <tr>
                            <th className="pb-3 pr-4">Batch</th>
                            <th className="pb-3 pr-4">Department</th>
                            <th className="pb-3">Passout year</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {batches.map((batch) => (
                            <tr key={batch.id}>
                              <td
                                data-label="Batch"
                                className="py-3 pr-4 font-medium text-white"
                              >
                                {batch.name}
                              </td>
                              <td
                                data-label="Department"
                                className="py-3 pr-4 text-slate-300"
                              >
                                {departments.find(
                                  (item) => item.id === batch.department_id,
                                )?.name || "—"}
                              </td>
                              <td
                                data-label="Passout year"
                                className="py-3 tabular-nums text-slate-300"
                              >
                                {batch.passout_year}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
                <Panel title="Create batch">
                  <form
                    className="space-y-3"
                    onSubmit={(event) =>
                      void submitAction(
                        event,
                        (form) =>
                          organizationDashboardService.createBatch({
                            name: String(form.get("name") || ""),
                            passout_year: Number(form.get("passout_year")),
                            department_id: form.get("department_id")
                              ? Number(form.get("department_id"))
                              : undefined,
                          }),
                        "Batch created.",
                      )
                    }
                  >
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="batch-name"
                    >
                      Batch name
                    </label>
                    <input
                      id="batch-name"
                      name="name"
                      required
                      className={inputClass}
                      placeholder="Batch 2026–2030"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="batch-year"
                    >
                      Passout year
                    </label>
                    <input
                      id="batch-year"
                      name="passout_year"
                      type="number"
                      min="2000"
                      max="2100"
                      defaultValue="2027"
                      required
                      className={inputClass}
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="batch-department"
                    >
                      Department
                    </label>
                    <select
                      id="batch-department"
                      name="department_id"
                      className={inputClass}
                    >
                      <option value="">No department</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                    <button className={buttonClass} disabled={submitting}>
                      {submitting ? "Creating…" : "Create batch"}
                    </button>
                  </form>
                </Panel>
              </div>
            )}

            {view === "assessments" && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <Panel title={`Assessments · ${assessments.length}`}>
                  {exams.controls}
                  {exams.rows.length === 0 ? (
                    <EmptyState>No matching assessments.</EmptyState>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {exams.rows.map((assessment) => (
                        <div
                          key={assessment.id}
                          className="flex flex-wrap items-center justify-between gap-4 py-4"
                        >
                          <div>
                            <p className="font-medium text-white">
                              {assessment.title}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {assessment.assessment_type} ·{" "}
                              {assessment.questions_count} questions ·{" "}
                              {assessment.duration_minutes} min
                            </p>
                          </div>
                          <span className="rounded-full border border-cyan-400/20 bg-cyan-400/5 px-3 py-1 text-xs text-cyan-200">
                            {assessment.status}
                          </span>
                          <a
                            className="underline"
                            href={
                              "/college/dashboard?view=results&assessment=" +
                              assessment.id
                            }
                          >
                            View results
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel
                  title="Create and assign assessment"
                  subtitle="One multiple-choice question is created with the assessment."
                >
                  <form
                    className="space-y-3"
                    onSubmit={(event) =>
                      void submitAction(
                        event,
                        (form) => {
                          const options = String(form.get("options") || "")
                            .split("\n")
                            .map((value) => value.trim())
                            .filter(Boolean);
                          if (
                            options.length < 2 ||
                            new Set(options.map((o) => o.toLowerCase()))
                              .size !== options.length ||
                            !options.includes(String(form.get("answer")))
                          )
                            throw new Error(
                              "Enter at least two distinct options and match the answer exactly.",
                            );
                          return organizationDashboardService.createCollegeAssessment(
                            {
                              department_id: form.get("department_id")
                                ? Number(form.get("department_id"))
                                : undefined,
                              batch_id: form.get("batch_id")
                                ? Number(form.get("batch_id"))
                                : undefined,
                              title: String(form.get("title") || ""),
                              description: String(
                                form.get("description") || "",
                              ),
                              assessment_type: "MCQ",
                              duration_minutes: Number(
                                form.get("duration") || 30,
                              ),
                              pass_marks: 5,
                              total_marks: 10,
                              questions: [
                                {
                                  question_type: "MCQ",
                                  skill_category: String(
                                    form.get("skill") || "General",
                                  ),
                                  question_text: String(
                                    form.get("question") || "",
                                  ),
                                  options,
                                  correct_option: String(
                                    form.get("answer") || "",
                                  ),
                                  marks: 10,
                                },
                              ],
                            },
                          );
                        },
                        "Assessment created and assigned.",
                      )
                    }
                  >
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-title"
                    >
                      Assessment title
                    </label>
                    <input
                      id="assessment-title"
                      name="title"
                      required
                      className={inputClass}
                      placeholder="Algorithms readiness"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-description"
                    >
                      Description
                    </label>
                    <input
                      id="assessment-description"
                      name="description"
                      className={inputClass}
                      placeholder="Optional"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-department"
                    >
                      Assign department
                    </label>
                    <select
                      id="assessment-department"
                      name="department_id"
                      className={inputClass}
                    >
                      <option value="">All college students</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-batch"
                    >
                      Assign batch
                    </label>
                    <select
                      id="assessment-batch"
                      name="batch_id"
                      className={inputClass}
                    >
                      <option value="">All eligible students</option>
                      {batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.name}
                        </option>
                      ))}
                    </select>
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-skill"
                    >
                      Skill category
                    </label>
                    <input
                      id="assessment-skill"
                      name="skill"
                      required
                      className={inputClass}
                      placeholder="Algorithms"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-question"
                    >
                      Question
                    </label>
                    <textarea
                      id="assessment-question"
                      name="question"
                      required
                      rows={3}
                      className={`${inputClass} h-auto py-3`}
                      placeholder="Enter the question"
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-options"
                    >
                      Options, one per line
                    </label>
                    <textarea
                      id="assessment-options"
                      name="options"
                      required
                      rows={4}
                      className={`${inputClass} h-auto py-3`}
                      placeholder={
                        "Option one\nOption two\nOption three\nOption four"
                      }
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-answer"
                    >
                      Correct option (exact text)
                    </label>
                    <input
                      id="assessment-answer"
                      name="answer"
                      required
                      className={inputClass}
                    />
                    <label
                      className="block text-xs font-medium text-slate-400"
                      htmlFor="assessment-duration"
                    >
                      Duration in minutes
                    </label>
                    <input
                      id="assessment-duration"
                      name="duration"
                      type="number"
                      min="1"
                      max="180"
                      defaultValue="30"
                      required
                      className={inputClass}
                    />
                    <button className={buttonClass} disabled={submitting}>
                      {submitting ? "Creating…" : "Create assessment"}
                    </button>
                  </form>
                </Panel>
              </div>
            )}

            {view === "results" && (
              <Panel title="Ranked assessment results">
                <label
                  htmlFor="results-assessment"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Assessment
                </label>
                <select
                  id="results-assessment"
                  value={assessmentId}
                  onChange={(event) => {
                    setResults([]);
                    setAssessmentId(event.target.value);
                  }}
                  className={`${inputClass} mb-5 max-w-xl`}
                >
                  <option value="">Choose an assessment</option>
                  {assessments.map((assessment) => (
                    <option key={assessment.id} value={assessment.id}>
                      {assessment.title}
                    </option>
                  ))}
                </select>
                {assessmentId && scores.controls}
                {!assessmentId ? (
                  <EmptyState>
                    Select an assessment to load its results.
                  </EmptyState>
                ) : scores.rows.length === 0 ? (
                  <EmptyState>No matching submissions.</EmptyState>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="text-xs uppercase text-slate-500">
                        <tr>
                          <th className="pb-3 pr-4">Rank</th>
                          <th className="pb-3 pr-4">Student</th>
                          <th className="pb-3 pr-4">Email</th>
                          <th className="pb-3 pr-4">Score</th>
                          <th className="pb-3 pr-4">Result</th>
                          <th className="pb-3">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {scores.rows.map((result) => (
                          <tr key={result.submission_id}>
                            <td
                              data-label="Rank"
                              className="py-3 pr-4 tabular-nums text-slate-400"
                            >
                              {result.rank}
                            </td>
                            <td
                              data-label="Student"
                              className="py-3 pr-4 font-medium text-white"
                            >
                              {result.student_name}
                            </td>
                            <td
                              data-label="Email"
                              className="py-3 pr-4 text-slate-300"
                            >
                              {result.student_email}
                            </td>
                            <td
                              data-label="Score"
                              className="py-3 pr-4 tabular-nums text-slate-300"
                            >
                              {result.percentage}%
                              <small className="block">
                                MCQ {result.mcq_score} · Coding{" "}
                                {result.coding_score}
                              </small>
                            </td>
                            <td data-label="Result" className="py-3 pr-4">
                              {result.is_passed ? (
                                <span className="text-emerald-300">Passed</span>
                              ) : (
                                <span className="text-amber-300">
                                  Needs review
                                </span>
                              )}
                            </td>
                            <td
                              data-label="Submitted"
                              className="py-3 text-slate-400"
                            >
                              {new Date(
                                result.submitted_at,
                              ).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            )}
          </>
        )}
      </main>
    </DashboardLayout>
  );
}

export default function CollegeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-white/[0.03]" />
      }
    >
      <CollegeDashboardPageContent />
    </Suspense>
  );
}
