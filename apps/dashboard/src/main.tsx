import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CircleAlert,
  Clipboard,
  FileCode2,
  FlaskConical,
  Folder,
  History,
  LayoutDashboard,
  ListFilter,
  PanelLeft,
  Plus,
  Search,
  ShieldCheck,
  SunMoon,
  Upload,
  Zap,
} from "lucide-react";
import type { Finding, Severity } from "@realitycheck/shared";
import {
  date,
  download,
  ms,
  percentage,
  reportSchema,
  statuses,
} from "./model";
import type {
  Audit,
  AuditSummary,
  Benchmark,
  Job,
  Rule,
  State,
  TestCase,
  TestRun,
} from "./model";
import type { RuntimeResult } from "@realitycheck/runtime";
import "./styles.css";

const nav = [
  ["Overview", LayoutDashboard],
  ["New audit", Plus],
  ["Findings", ListFilter],
  ["Test results", FlaskConical],
  ["Runtime verification", Activity],
  ["RealityBench", ChartNoAxesColumn],
  ["Scan history", History],
  ["Detection rules", BookOpen],
] as const;
type Page = (typeof nav)[number][0];
const ordered: Severity[] = ["critical", "high", "medium", "low", "info"];
const label = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).replaceAll("-", " ");
const initial: State = {
  root: "",
  job: null,
  audits: [],
  testRun: null,
  benchmark: null,
  runtime: null,
};

function Chip({ value }: { value: string }) {
  return (
    <span className={`chip ${value}`}>
      <i />
      {label(value)}
    </span>
  );
}
function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Activity size={22} />
      </div>
      <strong>{title}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}
function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
function Metric({
  name,
  value,
  foot,
  tone,
}: {
  name: string;
  value: string | number;
  foot?: string | undefined;
  tone?: string | undefined;
}) {
  return (
    <div className="metric">
      <div>{name}</div>
      <strong className={tone}>{value}</strong>
      {foot && <small>{foot}</small>}
    </div>
  );
}
function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function Copy({
  value,
  title = "Copy details",
}: {
  value: string;
  title?: string;
}) {
  const [state, setState] = useState("");
  return (
    <button
      className="quiet"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("Copied");
        } catch {
          setState("Copy unavailable");
        }
      }}
    >
      <Clipboard size={15} />
      {state || title}
    </button>
  );
}
function SearchBox({
  value,
  change,
  name,
}: {
  value: string;
  change: (value: string) => void;
  name: string;
}) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        type="search"
        aria-label={name}
        placeholder={name}
        value={value}
        onChange={(event) => change(event.target.value)}
      />
    </label>
  );
}
function Bars({ items }: { items: [string, number, string?][] }) {
  const max = Math.max(1, ...items.map(([, total]) => total));
  return (
    <ul className="bars">
      {items.map(([name, count, tone]) => (
        <li key={name}>
          <span>{name}</span>
          <div className="track" aria-hidden="true">
            <span
              className={tone}
              style={{ width: `${(count / max) * 100}%` }}
            />
          </div>
          <strong>{count}</strong>
        </li>
      ))}
    </ul>
  );
}
function findingLocation(f: Finding) {
  return [f.file, f.line, f.column]
    .filter((part) => part !== undefined)
    .join(":");
}
function sortedFindings(findings: Finding[]) {
  return [...findings].sort(
    (a, b) => ordered.indexOf(a.severity) - ordered.indexOf(b.severity),
  );
}
function FindingRow({
  finding,
  select,
  current,
}: {
  finding: Finding;
  select: () => void;
  current?: boolean;
}) {
  return (
    <button className="finding-row" onClick={select} aria-pressed={current}>
      <span className="finding-icon">
        <FileCode2 size={16} />
      </span>
      <span className="finding-title">
        <strong>{finding.title}</strong>
        <code>{findingLocation(finding) || finding.ruleId}</code>
      </span>
      <Chip value={finding.severity} />
      <ChevronRight className="chevron" size={15} />
    </button>
  );
}

function Overview({
  audit,
  audits,
  run,
  open,
  inspect,
}: {
  audit: Audit | null;
  audits: AuditSummary[];
  run: TestRun | null;
  open: (p: Page) => void;
  inspect: (id: string) => void;
}) {
  const report = audit?.report;
  const findings = report?.findings ?? [];
  const confirmed = findings.filter((f) => f.status === "confirmed").length;
  const suspected = findings.filter((f) => f.status === "suspected").length;
  const verified = findings.filter((f) => f.status === "verified").length;
  const unverified = findings.filter((f) => f.status === "unverified").length;
  const totals = (key: (finding: Finding) => string): [string, number][] =>
    Array.from(
      findings.reduce((counts, item) => {
        const group = key(item);
        counts.set(group, (counts.get(group) ?? 0) + 1);
        return counts;
      }, new Map<string, number>()),
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  return (
    <>
      <Heading
        title="Audit overview"
        description="Review scan findings and the evidence behind them."
      >
        <button className="primary" onClick={() => open("New audit")}>
          <Plus size={17} />
          New audit
        </button>
      </Heading>
      {report && audit ? (
        <>
          <div className="project-band">
            <div className="project-icon">
              <Folder size={22} />
            </div>
            <div>
              <strong>{audit.path}</strong>
              <span>
                {date(audit.timestamp)} <b>·</b> {label(report.framework)}{" "}
                <b>·</b> {ms(report.statistics.durationMs)}
                {audit.commit && (
                  <>
                    {" "}
                    <b>·</b>{" "}
                    <code title={audit.commit}>{audit.commit.slice(0, 8)}</code>
                  </>
                )}
              </span>
            </div>
            <span className="project-status">
              <Check size={15} /> Scan complete
            </span>
          </div>
          <div className="metrics">
            <Metric
              name="Files scanned"
              value={report.statistics.scanned}
              foot={
                report.statistics.ruleExecutions === undefined
                  ? undefined
                  : `${report.statistics.ruleExecutions} rule executions`
              }
            />
            <Metric
              name="Confirmed findings"
              value={confirmed}
              foot="Source observations"
              tone="red-text"
            />
            <Metric
              name="Suspected defects"
              value={suspected}
              foot="Review recommended"
              tone="orange-text"
            />
            <Metric
              name={
                verified || unverified ? "Verified findings" : "Scan duration"
              }
              value={
                verified || unverified
                  ? verified
                  : ms(report.statistics.durationMs)
              }
              foot={
                verified || unverified
                  ? `${unverified} unverified`
                  : `${report.statistics.skipped} files skipped`
              }
            />
          </div>
          <div className="overview-grid">
            <Panel title="Findings by severity">
              <Bars
                items={ordered.map((level) => [
                  label(level),
                  findings.filter((f) => f.severity === level).length,
                  level,
                ])}
              />
            </Panel>
            <Panel
              title="Findings to review"
              action={
                <button
                  className="link-button"
                  onClick={() => open("Findings")}
                >
                  View all <ArrowRight size={14} />
                </button>
              }
            >
              {findings.length ? (
                <div className="rows">
                  {sortedFindings(findings)
                    .slice(0, 4)
                    .map((f) => (
                      <FindingRow
                        key={f.id}
                        finding={f}
                        select={() => inspect(f.id)}
                      />
                    ))}
                </div>
              ) : (
                <Empty title="No matching findings" />
              )}
            </Panel>
            <Panel title="Findings by detection rule">
              {findings.length ? (
                <Bars items={totals((f) => f.ruleId)} />
              ) : (
                <Empty title="No findings in this scan" />
              )}
            </Panel>
            <Panel title="Findings by source directory">
              {findings.length ? (
                <Bars
                  items={totals(
                    (f) => f.file?.split("/").slice(0, -1).join("/") || ".",
                  )}
                />
              ) : (
                <Empty title="No findings in this scan" />
              )}
            </Panel>
          </div>
          {!!report.diagnostics.length && (
            <Panel title="Skipped sources">
              <ul className="diagnostics">
                {report.diagnostics.map((item) => (
                  <li key={item.file}>
                    <code>{item.file}</code> {item.message}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      ) : (
        <Panel title="No audit selected">
          <Empty title="Run a scan or import a report">
            <button className="secondary" onClick={() => open("New audit")}>
              Configure a scan <ArrowRight size={16} />
            </button>
          </Empty>
        </Panel>
      )}
      <div className="overview-grid lower">
        <Panel
          title="Internal test results"
          action={
            <button
              className="link-button"
              onClick={() => open("Test results")}
            >
              Open tests <ArrowRight size={14} />
            </button>
          }
        >
          {run ? (
            <Bars
              items={statuses
                .filter((status) =>
                  run.cases.some((item) => item.status === status),
                )
                .map((status) => [
                  label(status),
                  run.cases.filter((item) => item.status === status).length,
                  status,
                ])}
            />
          ) : (
            <Empty title="No Vitest run recorded" />
          )}
        </Panel>
        <Panel title="Recent scan durations">
          {audits.length > 1 ? (
            <ul className="duration-list">
              {audits.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <span>{item.path}</span>
                  <code>{ms(item.duration)}</code>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Scan history needs two audits" />
          )}
        </Panel>
      </div>
    </>
  );
}

function AuditForm({
  root,
  rules,
  busy,
  submit,
}: {
  root: string;
  rules: Rule[];
  busy: boolean;
  submit: (input: unknown) => void;
}) {
  const [path, setPath] = useState(".");
  const [selection, setSelection] = useState<string[] | null>(null);
  const selected = selection ?? rules.map((rule) => rule.id);
  const [severity, setSeverity] = useState("info");
  const [exclude, setExclude] = useState("");
  return (
    <>
      <Heading
        title="New audit"
        description="Run static analysis using the local RealityCheck engine."
      />
      <form
        className="audit-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          submit({
            path,
            rules: selected,
            severity,
            exclude: exclude
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean),
          });
        }}
      >
        <Panel title="Project directory">
          <div className="fields">
            <label>
              Path relative to authorized directory
              <input
                required
                value={path}
                onChange={(event) => setPath(event.target.value)}
              />
            </label>
            <code className="root-path">
              {root || "Connecting to local server…"}
            </code>
            {root.replaceAll("\\", "/").endsWith("/realitycheck") && (
              <div className="inline">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setPath("examples/broken-react-app")}
                >
                  Broken React example
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setPath("examples/working-react-app")}
                >
                  Working React example
                </button>
              </div>
            )}
          </div>
        </Panel>
        <Panel title="Detection rules">
          <div className="rule-select">
            {rules.map((rule) => (
              <label key={rule.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(rule.id)}
                  onChange={(event) =>
                    setSelection(
                      event.target.checked
                        ? [...selected, rule.id]
                        : selected.filter((id) => id !== rule.id),
                    )
                  }
                />
                <code>{rule.id}</code>
                <span>{rule.name}</span>
              </label>
            ))}
          </div>
        </Panel>
        <Panel title="Report scope">
          <div className="fields">
            <label>
              Minimum reported severity
              <select
                value={severity}
                onChange={(event) => setSeverity(event.target.value)}
              >
                {[...ordered].reverse().map((level) => (
                  <option key={level} value={level}>
                    {label(level)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Exclude globs, one per line
              <textarea
                rows={3}
                value={exclude}
                placeholder="**/*.generated.ts"
                onChange={(event) => setExclude(event.target.value)}
              />
            </label>
          </div>
        </Panel>
        <button
          className="primary"
          type="submit"
          disabled={busy || !selected.length || !root}
        >
          <Zap size={16} />
          Run static audit
        </button>
      </form>
    </>
  );
}

function Findings({
  audit,
  selected,
  setSelected,
}: {
  audit: Audit | null;
  selected: string;
  setSelected: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [rule, setRule] = useState("");
  const [group, setGroup] = useState(false);
  const source = audit?.report.findings ?? [];
  const items = sortedFindings(
    source.filter(
      (f) =>
        (!level || f.severity === level) &&
        (!rule || f.ruleId === rule) &&
        `${f.title} ${f.file} ${f.ruleId} ${f.status}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    ),
  );
  const current = items.find((f) => f.id === selected) ?? items[0];
  const groups = group
    ? [...new Set(items.map((f) => f.file ?? "Unknown file"))]
    : [""];
  return (
    <>
      <Heading
        title="Findings"
        description={
          audit
            ? `${source.length} findings in ${audit.path}`
            : "Select an audit or import a JSON report."
        }
      >
        {audit && (
          <>
            <button
              className="secondary"
              onClick={() => download(audit.report, "realitycheck.json")}
            >
              <ArrowDownToLine size={16} />
              JSON
            </button>
            {audit.timestamp && (
              <a className="secondary" href={`/api/audit/${audit.id}/html`}>
                HTML report
              </a>
            )}
          </>
        )}
      </Heading>
      <div className="filters">
        <SearchBox value={query} change={setQuery} name="Search findings" />
        <select
          aria-label="Filter severity"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          <option value="">All severities</option>
          {ordered.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter detection rule"
          value={rule}
          onChange={(e) => setRule(e.target.value)}
        >
          <option value="">All rules</option>
          {[...new Set(source.map((f) => f.ruleId))].sort().map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={group}
            onChange={(e) => setGroup(e.target.checked)}
          />
          Group by file
        </label>
      </div>
      <div className="inspector">
        <Panel title={`Results (${items.length})`}>
          {items.length ? (
            groups.map((name) => (
              <div key={name}>
                {name && (
                  <div className="group-title">
                    <code>{name}</code>
                  </div>
                )}
                {items
                  .filter((f) => !group || (f.file ?? "Unknown file") === name)
                  .map((f) => (
                    <FindingRow
                      key={f.id}
                      finding={f}
                      current={current?.id === f.id}
                      select={() => setSelected(f.id)}
                    />
                  ))}
              </div>
            ))
          ) : (
            <Empty title="No findings match" />
          )}
        </Panel>
        <Panel title="Evidence">
          {current ? (
            <div className="detail">
              <div className="inline">
                <code className="rule-id">{current.ruleId}</code>
                <Chip value={current.severity} />
                <Chip value={current.status} />
              </div>
              <h3>{current.title}</h3>
              <p>{current.description}</p>
              <dl>
                <dt>Confidence</dt>
                <dd>{label(current.confidence)}</dd>
                <dt>Location</dt>
                <dd>
                  <code>{findingLocation(current) || "Unavailable"}</code>
                </dd>
              </dl>
              {current.snippet && <pre>{current.snippet}</pre>}
              <h4>Observations</h4>
              <ul className="observations">
                {current.evidence.map((e, i) => (
                  <li key={i}>
                    <code>{e.kind}</code>
                    <span>{e.message}</span>
                  </li>
                ))}
              </ul>
              <h4>Recommended fix</h4>
              <p>{current.recommendation}</p>
              <Copy
                value={`${current.ruleId} ${current.title}\n${findingLocation(current)}\n${current.evidence.map((item) => item.message).join("\n")}\n${current.recommendation}`}
              />
            </div>
          ) : (
            <Empty title="Select a finding to inspect" />
          )}
        </Panel>
      </div>
    </>
  );
}

function TestResults({
  run,
  job,
  busy,
  execute,
  cancel,
  runtime,
  benchmark,
  open,
}: {
  run: TestRun | null;
  job: Job | null;
  busy: boolean;
  execute: (mode: string) => void;
  cancel: () => void;
  runtime: RuntimeResult | null;
  benchmark: Benchmark | null;
  open: (page: Page) => void;
}) {
  const [suite, setSuite] = useState("");
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("name");
  const [group, setGroup] = useState("");
  const [runMode, setRunMode] = useState("unit");
  const [category, setCategory] = useState("internal");
  const cases = run?.cases ?? [];
  const counts = Object.fromEntries(
    statuses.map((status) => [
      status,
      cases.filter((test) => test.status === status).length,
    ]),
  );
  const executed =
    (counts.passed ?? 0) + (counts.failed ?? 0) + (counts["timed-out"] ?? 0);
  const tests = cases
    .filter(
      (test) =>
        (!suite || test.suite === suite) &&
        (!filter || test.status === filter) &&
        `${test.name} ${test.file}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "duration"
        ? (b.duration ?? -1) - (a.duration ?? -1)
        : a.name.localeCompare(b.name),
    );
  const groupKey = (test: TestCase) =>
    group === "file"
      ? test.file
      : group === "rule"
        ? (test.rule ?? "No rule association")
        : "";
  const groups = [...new Set(tests.map(groupKey))];
  return (
    <>
      <Heading
        title="Test results"
        description="Inspect actual test cases and their execution evidence."
      >
        <button
          className="primary"
          disabled={busy}
          onClick={() => execute("all")}
        >
          <FlaskConical size={16} />
          Run all tests
        </button>
      </Heading>
      <div className="filters">
        <label>
          Results category{" "}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="internal">RealityCheck internal tests</option>
            <option value="contracts">Application functionality</option>
            <option value="benchmark">RealityBench fixture evaluations</option>
          </select>
        </label>
      </div>
      {category === "contracts" ? (
        <>
          {runtime?.mode === "contract" && <RuntimeEvidence result={runtime} />}
          <button
            className="secondary"
            onClick={() => open("Runtime verification")}
          >
            Open runtime verification <ArrowRight size={15} />
          </button>
        </>
      ) : category === "benchmark" ? (
        <>
          <Panel title="RealityBench fixture results">
            {benchmark ? (
              <Bars
                items={[
                  ["Correct labels", benchmark.tp + benchmark.tn, "passed"],
                  ["Mismatches", benchmark.fp + benchmark.fn, "failed"],
                ]}
              />
            ) : (
              <Empty title="No benchmark has been run" />
            )}
          </Panel>
          <button className="secondary" onClick={() => open("RealityBench")}>
            Open RealityBench <ArrowRight size={15} />
          </button>
        </>
      ) : (
        <>
          <div className="filters">
            <select
              aria-label="Suite to run"
              value={runMode}
              onChange={(e) => setRunMode(e.target.value)}
            >
              <option value="unit">Unit suite</option>
              <option value="integration">Integration suite</option>
            </select>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => execute(runMode)}
            >
              Run selected suite
            </button>
            <button
              className="secondary"
              disabled={busy || !(counts.failed || counts["timed-out"])}
              onClick={() => execute("failed")}
            >
              Rerun failed
            </button>
            {job?.kind === "tests" && job.status === "running" && (
              <button className="secondary" onClick={cancel}>
                Cancel tests
              </button>
            )}
            {run && (
              <button
                className="secondary"
                onClick={() => download(run, "realitycheck-tests.json")}
              >
                <ArrowDownToLine size={16} />
                Export results
              </button>
            )}
          </div>
          {run ? (
            <>
              <div className="run-meta">
                <span>
                  <strong>{cases.length} cases</strong> · {date(run.timestamp)}{" "}
                  · {ms(run.duration)}{" "}
                  {run.commit && (
                    <code title={run.commit}>{run.commit.slice(0, 8)}</code>
                  )}
                </span>
                <span title="Passed divided by passed, failed and timed-out cases">
                  {percentage(
                    executed ? (counts.passed ?? 0) / executed : null,
                  )}{" "}
                  pass rate
                </span>
              </div>
              <div className="metrics test-metrics">
                {statuses.map((status) => (
                  <Metric
                    key={status}
                    name={label(status)}
                    value={counts[status] ?? 0}
                    tone={
                      status === "passed"
                        ? "green-text"
                        : status === "failed"
                          ? "red-text"
                          : undefined
                    }
                  />
                ))}
              </div>
              <div className="filters">
                <SearchBox
                  value={query}
                  change={setQuery}
                  name="Search tests"
                />
                <select
                  aria-label="Filter test status"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {statuses.map((v) => (
                    <option key={v} value={v}>
                      {label(v)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter test suite"
                  value={suite}
                  onChange={(e) => setSuite(e.target.value)}
                >
                  <option value="">All suites</option>
                  <option>Unit</option>
                  <option>Integration</option>
                </select>
                <select
                  aria-label="Sort tests"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="name">Name A–Z</option>
                  <option value="duration">Longest first</option>
                </select>
                <select
                  aria-label="Group tests"
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  <option value="">Ungrouped</option>
                  <option value="file">Group by file</option>
                  <option value="rule">Group by rule</option>
                </select>
              </div>
              <Panel title={`Cases (${tests.length})`}>
                {tests.length ? (
                  <div className="test-list">
                    {groups.map((name) => (
                      <div key={name}>
                        {name && (
                          <div className="group-title">
                            <code>{name}</code>
                          </div>
                        )}
                        {tests
                          .filter((test) => groupKey(test) === name)
                          .map((test, i) => (
                            <details key={test.file + test.name + i}>
                              <summary>
                                <span>
                                  <strong>{test.name}</strong>
                                  <code>
                                    {test.file} · {test.suite}
                                    {test.rule ? ` · ${test.rule}` : ""}
                                  </code>
                                </span>
                                <Chip value={test.status} />
                                <span className="mono">
                                  {test.duration === null
                                    ? "—"
                                    : ms(test.duration)}
                                </span>
                              </summary>
                              <div className="case-detail">
                                <p>
                                  Recorded by Vitest at {date(run.timestamp)}.
                                </p>
                                {test.error && (
                                  <>
                                    <pre>{test.error}</pre>
                                    <Copy
                                      value={test.error}
                                      title="Copy failure details"
                                    />
                                  </>
                                )}
                              </div>
                            </details>
                          ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty title="No tests match these filters" />
                )}
              </Panel>
              <details className="logs">
                <summary>Runner logs</summary>
                <pre>
                  {run.log || "Vitest did not emit a supported summary line."}
                </pre>
              </details>
            </>
          ) : (
            <Panel title="Internal test execution">
              <Empty title="No test run recorded">
                <p>
                  Run all tests or select a suite. Results come from the Vitest
                  JSON reporter.
                </p>
              </Empty>
            </Panel>
          )}
        </>
      )}
    </>
  );
}

function HistoryView({
  audits,
  choose,
}: {
  audits: AuditSummary[];
  choose: (id: string) => void;
}) {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [comparison, setComparison] = useState<null | {
    added: Finding[];
    resolved: Finding[];
    unchanged: Finding[];
    changed: Finding[];
    duration: number;
  }>(null);
  const [error, setError] = useState("");
  async function compare() {
    try {
      const getAudit = async (id: string): Promise<Audit> => {
        const response = await fetch(`/api/audit/${id}`);
        if (!response.ok) throw new Error("One of the reports is unavailable.");
        return response.json();
      };
      const [old, next] = await Promise.all([
        getAudit(before),
        getAudit(after),
      ]);
      if (old.path !== next.path)
        throw new Error("Choose two audits of the same project path.");
      const previous = new Map(old.report.findings.map((f) => [f.id, f]));
      const current = new Map(next.report.findings.map((f) => [f.id, f]));
      const retained = next.report.findings.filter((f) => previous.has(f.id));
      const changed = (f: Finding) =>
        previous.get(f.id)?.severity !== f.severity;
      setComparison({
        added: next.report.findings.filter((f) => !previous.has(f.id)),
        resolved: old.report.findings.filter((f) => !current.has(f.id)),
        unchanged: retained.filter((f) => !changed(f)),
        changed: retained.filter(changed),
        duration:
          next.report.statistics.durationMs - old.report.statistics.durationMs,
      });
      setError("");
    } catch (e) {
      setComparison(null);
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Heading
        title="Scan history"
        description="Open a saved audit or compare two scans of the same project."
      />
      <Panel title="Saved audits">
        {audits.length ? (
          <div className="rows">
            {audits.map((audit) => (
              <button
                key={audit.id}
                className="finding-row"
                onClick={() => choose(audit.id)}
              >
                <span className="finding-icon">
                  <History size={17} />
                </span>
                <span className="finding-title">
                  <strong>{audit.path}</strong>
                  <code>{date(audit.timestamp)}</code>
                </span>
                <span>{audit.findings} findings</span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        ) : (
          <Empty title="No saved audits yet" />
        )}
      </Panel>
      {audits.length > 1 && (
        <Panel title="Compare audits">
          <div className="fields">
            <label>
              Baseline
              <select
                value={before}
                onChange={(e) => {
                  setBefore(e.target.value);
                  setComparison(null);
                }}
              >
                <option value="">Select a baseline</option>
                {audits.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.path} · {date(item.timestamp)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Comparison
              <select
                value={after}
                onChange={(e) => {
                  setAfter(e.target.value);
                  setComparison(null);
                }}
              >
                <option value="">Select a comparison</option>
                {audits.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.path} · {date(item.timestamp)}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button
                className="primary"
                onClick={compare}
                disabled={!before || !after || before === after}
              >
                Compare scans
              </button>
            </div>
            {error && <span role="alert">{error}</span>}
            {comparison && (
              <>
                <p>
                  Duration change {comparison.duration >= 0 ? "+" : "−"}
                  {ms(Math.abs(comparison.duration))}. Changes use report
                  location fingerprints and can reflect rule scope or moved
                  lines.
                </p>
                {(["added", "resolved", "unchanged", "changed"] as const).map(
                  (key) => (
                    <details key={key}>
                      <summary>
                        {label(key)} ({comparison[key].length})
                      </summary>
                      <ul>
                        {comparison[key].map((f) => (
                          <li key={f.id}>
                            <code>
                              {f.ruleId} · {findingLocation(f)}
                            </code>{" "}
                            {f.title}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ),
                )}
              </>
            )}
          </div>
        </Panel>
      )}
    </>
  );
}

function BenchView({
  run,
  execute,
  busy,
}: {
  run: Benchmark | null;
  execute: () => void;
  busy: boolean;
}) {
  return (
    <>
      <Heading
        title="RealityBench"
        description="Measure static detection against labeled positive and negative fixtures."
      >
        <button className="primary" disabled={busy} onClick={execute}>
          <Zap size={16} />
          Run benchmark
        </button>
      </Heading>
      {run ? (
        <>
          <div className="run-meta">
            {run.cases.length} labeled cases · {date(run.timestamp)} ·{" "}
            {run.averageDuration.toFixed(2)} ms / case
          </div>
          <div className="metrics">
            <Metric
              name="Precision"
              value={percentage(run.precision)}
              foot="TP / (TP + FP)"
            />
            <Metric
              name="Recall"
              value={percentage(run.recall)}
              foot="TP / (TP + FN)"
            />
            <Metric
              name="F1 score"
              value={percentage(run.f1)}
              foot="2TP / (2TP + FP + FN)"
            />
            <Metric
              name="Fixture duration"
              value={ms(run.duration)}
              foot="Parsing and rule execution"
            />
          </div>
          <div className="overview-grid">
            <Panel title="Confusion matrix">
              <table>
                <thead>
                  <tr>
                    <th>Expected</th>
                    <th>Detected</th>
                    <th>Clear</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Defect</th>
                    <td>{run.tp} TP</td>
                    <td>{run.fn} FN</td>
                  </tr>
                  <tr>
                    <th>Clear</th>
                    <td>{run.fp} FP</td>
                    <td>{run.tn} TN</td>
                  </tr>
                </tbody>
              </table>
            </Panel>
            <Panel title="Per-rule accuracy">
              <table>
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1</th>
                  </tr>
                </thead>
                <tbody>
                  {run.byRule.map((item) => (
                    <tr key={item.id}>
                      <th>
                        <code>{item.id}</code>
                      </th>
                      <td>{percentage(item.precision)}</td>
                      <td>{percentage(item.recall)}</td>
                      <td>{percentage(item.f1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
          <Panel title="Fixture evidence">
            <div className="test-list">
              {run.cases.map((item) => (
                <details key={item.id + item.name}>
                  <summary>
                    <span>
                      <strong>{item.name}</strong>
                      <code>
                        {item.id} · expected{" "}
                        {item.expected ? "finding" : "clear"} · observed{" "}
                        {item.detected ? "finding" : "clear"}
                      </code>
                    </span>
                    <Chip
                      value={
                        item.detected === item.expected ? "passed" : "failed"
                      }
                    />
                  </summary>
                  <div className="case-detail">
                    <pre>{item.source}</pre>
                  </div>
                </details>
              ))}
            </div>
          </Panel>
        </>
      ) : (
        <Panel title="Fixture evaluation">
          <Empty title="No benchmark has been run" />
        </Panel>
      )}
    </>
  );
}

function RuntimeEvidence({ result }: { result: RuntimeResult }) {
  return (
    <Panel
      title={result.name}
      action={
        <button
          className="link-button"
          onClick={() => download(result, "realitycheck-runtime.json")}
        >
          Export JSON <ArrowDownToLine size={15} />
        </button>
      }
    >
      <div className="detail">
        <div className="inline">
          <Chip value={result.status} />
          <code>{result.origin}</code>
          <span>
            {date(result.timestamp)} · {ms(result.duration)}
          </span>
        </div>
        <dl>
          <dt>Responses</dt>
          <dd>{result.network.responses}</dd>
          <dt>Failed requests</dt>
          <dd>{result.network.failed}</dd>
          <dt>HTTP errors</dt>
          <dd>{result.network.httpErrors}</dd>
          <dt>Blocked requests</dt>
          <dd>{result.network.blocked}</dd>
          <dt>Page errors</dt>
          <dd>{result.pageErrors}</dd>
          <dt>Interactive elements</dt>
          <dd>{result.interactiveElements ?? "Unavailable"}</dd>
        </dl>
      </div>
      {result.steps.length > 0 && (
        <div className="test-list">
          {result.steps.map((step) => (
            <details key={step.index}>
              <summary>
                <span>
                  <strong>
                    {step.index}. {label(step.operation)}
                  </strong>
                  <code>{label(step.kind)}</code>
                </span>
                <Chip value={step.status} />
                <code>{ms(step.duration)}</code>
              </summary>
              <div className="case-detail">
                <p>Expected: {step.expected}</p>
                <p>Observed: {step.observation}</p>
              </div>
            </details>
          ))}
        </div>
      )}
    </Panel>
  );
}

function RuntimeView({
  result,
  submit,
  busy,
}: {
  result: RuntimeResult | null;
  submit: (input: unknown) => void;
  busy: boolean;
}) {
  const [mode, setMode] = useState("passive");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("");
  const [authorize, setAuthorize] = useState(false);
  return (
    <>
      <Heading
        title="Runtime verification"
        description="Observe or verify a trusted local test application in an isolated browser."
      />
      <form
        className="audit-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit(
            mode === "passive"
              ? { mode, url }
              : { mode, source, allowInteractions: authorize },
          );
        }}
      >
        <Panel title="Browser run configuration">
          <div className="fields">
            <label>
              Run type
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="passive">Passive observation</option>
                <option value="contract">Functionality contract</option>
              </select>
            </label>
            {mode === "passive" ? (
              <label>
                Local application URL
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="http://127.0.0.1:5173/"
                />
              </label>
            ) : (
              <>
                <label>
                  Contract YAML or JSON
                  <textarea
                    required
                    rows={10}
                    value={source}
                    onChange={(event) => setSource(event.target.value)}
                    placeholder="name: Verify the dashboard heading"
                    spellCheck={false}
                  />
                </label>
                <label className="checkbox" style={{ display: "flex" }}>
                  <input
                    type="checkbox"
                    checked={authorize}
                    onChange={(event) => setAuthorize(event.target.checked)}
                  />
                  Authorize the clicks, edits and downloads defined in this
                  contract
                </label>
              </>
            )}
            <p>
              Only HTTP on 127.0.0.1 is supported. Redirects, cross-origin
              requests, WebSockets and write HTTP methods are blocked.
            </p>
            <div>
              <button className="primary" disabled={busy}>
                <Activity size={16} />
                {mode === "passive" ? "Run passive audit" : "Run contract"}
              </button>
            </div>
          </div>
        </Panel>
      </form>
      {result ? (
        <RuntimeEvidence result={result} />
      ) : (
        <Panel title="Browser evidence">
          <Empty title="No browser run recorded" />
        </Panel>
      )}
    </>
  );
}

function App() {
  const [page, setPage] = useState<Page>("Overview");
  const [shell, setShell] = useState<State>(initial);
  const [rules, setRules] = useState<Rule[]>([]);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [selected, setSelected] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("rc-theme") ?? "system",
  );
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [pending, setPending] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const key = useRef("");
  const newest = shell.audits[0]?.id;
  const seenNewest = useRef<string | undefined>(undefined);
  const busy =
    pending ||
    shell.job?.status === "running" ||
    shell.job?.status === "saving";

  useEffect(() => {
    let active = true;
    let stream: EventSource | undefined;
    fetch("/api/state")
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<State>;
      })
      .then((data) => {
        if (!active) return;
        key.current = data.key ?? "";
        setRules(data.rules ?? []);
        setShell(data);
        stream = new EventSource("/api/events");
        stream.onopen = () => setConnected(true);
        stream.onerror = () => setConnected(false);
        stream.addEventListener("state", (event) =>
          setShell(JSON.parse(event.data)),
        );
        stream.addEventListener("progress", (event) =>
          setShell((previous) => ({
            ...previous,
            job: JSON.parse(event.data),
          })),
        );
      })
      .catch(() => {
        if (active)
          setError(
            "The local dashboard server is unavailable. Restart it and reload.",
          );
      });
    return () => {
      active = false;
      stream?.close();
    };
  }, []);

  async function openAudit(id: string) {
    try {
      const response = await fetch(`/api/audit/${id}`);
      if (!response.ok)
        throw new Error("The saved report could not be loaded.");
      const record = (await response.json()) as Audit;
      setAudit(record);
      setSelected("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    if (newest && seenNewest.current !== newest) {
      seenNewest.current = newest;
      void openAudit(newest);
    }
  }, [newest]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("rc-theme", theme);
  }, [theme]);
  const cycle = () =>
    setTheme((t) =>
      t === "system" ? "dark" : t === "dark" ? "light" : "system",
    );

  async function post(route: string, body: unknown = {}) {
    setError("");
    setPending(true);
    try {
      const response = await fetch(route, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-RealityCheck-Key": key.current,
        },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "The operation could not complete.");
      if (route === "/api/audit") setPage("Overview");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }

  async function importFile(input: File) {
    setError("");
    try {
      if (input.size > 8_000_000)
        throw new Error("The import is larger than 8 MB.");
      const report = reportSchema.parse(JSON.parse(await input.text()));
      setAudit({ id: "imported", path: input.name, timestamp: null, report });
      setSelected("");
      setPage("Overview");
    } catch (e) {
      setError(
        e instanceof Error && e.message.includes("8 MB")
          ? e.message
          : "Choose a valid RealityCheck schema version 1 JSON report.",
      );
    }
  }

  return (
    <div className={`app ${collapsed ? "collapsed" : ""}`}>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={20} strokeWidth={2.2} />
          </div>
          <span>
            RealityCheck<small>Verification workspace</small>
          </span>
        </div>
        <nav aria-label="Workspace">
          <div className="nav-label">WORKSPACE</div>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              onClick={() => setPage(name)}
              aria-current={page === name ? "page" : undefined}
            >
              <Icon size={17} />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className={connected ? "online" : ""} />
          <span>
            {connected
              ? "Local engine connected"
              : "Connecting to local engine"}
          </span>
        </div>
      </aside>
      <div className="workspace">
        <header className="toolbar">
          <button
            className="icon-button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft size={19} />
          </button>
          <span className="breadcrumb">
            Workspace <ChevronRight size={13} /> <strong>{page}</strong>
          </span>
          <div className="toolbar-actions">
            <input
              type="file"
              accept=".json,application/json"
              ref={file}
              hidden
              onChange={(event) => {
                const input = event.target.files?.[0];
                if (input) void importFile(input);
                event.target.value = "";
              }}
            />
            <button
              className="quiet import"
              aria-label="Import report"
              onClick={() => file.current?.click()}
            >
              <Upload size={15} />
              <span>Import report</span>
            </button>
            <button
              className="icon-button"
              aria-label={`Theme: ${theme}. Change theme`}
              title={`Theme: ${theme}`}
              onClick={cycle}
            >
              <SunMoon size={18} />
            </button>
          </div>
        </header>
        <main id="content" tabIndex={-1}>
          {error && (
            <div className="notice failure" role="alert">
              <CircleAlert size={17} />
              {error}
            </div>
          )}
          {shell.job &&
            (shell.job.status !== "completed" ||
              shell.job.kind === "tests") && (
              <div
                className={`notice ${shell.job.status === "failed" ? "failure" : ""}`}
                role="status"
              >
                <Activity size={17} />
                <span>{shell.job.detail}</span>
                {shell.job.status === "running" &&
                  shell.job.kind !== "tests" && (
                    <button
                      className="secondary"
                      onClick={() => void post("/api/cancel")}
                    >
                      Cancel run
                    </button>
                  )}
              </div>
            )}
          {page === "Overview" && (
            <Overview
              audit={audit}
              audits={shell.audits}
              run={shell.testRun}
              open={setPage}
              inspect={(id) => {
                setSelected(id);
                setPage("Findings");
              }}
            />
          )}
          {page === "New audit" && (
            <AuditForm
              root={shell.root}
              rules={rules}
              busy={busy}
              submit={(input) => void post("/api/audit", input)}
            />
          )}
          {page === "Findings" && (
            <Findings
              audit={audit}
              selected={selected}
              setSelected={setSelected}
            />
          )}
          {page === "Test results" && (
            <TestResults
              run={shell.testRun}
              job={shell.job}
              busy={busy}
              execute={(mode) => void post("/api/tests", { mode })}
              cancel={() => void post("/api/cancel")}
              runtime={shell.runtime}
              benchmark={shell.benchmark}
              open={setPage}
            />
          )}
          {page === "Scan history" && (
            <HistoryView
              audits={shell.audits}
              choose={(id) => {
                void openAudit(id);
                setPage("Overview");
              }}
            />
          )}
          {page === "Runtime verification" && (
            <RuntimeView
              result={shell.runtime}
              busy={busy}
              submit={(input) => void post("/api/runtime", input)}
            />
          )}
          {page === "RealityBench" && (
            <BenchView
              run={shell.benchmark}
              execute={() => void post("/api/benchmark")}
              busy={busy}
            />
          )}
          {page === "Detection rules" && (
            <>
              <Heading
                title="Detection rules"
                description="Review the evidence criteria and recommended fixes for installed rules."
              />
              <Panel title={`Installed rules (${rules.length})`}>
                <div className="test-list">
                  {rules.map((rule) => (
                    <details key={rule.id}>
                      <summary>
                        <span>
                          <strong>{rule.name}</strong>
                          <code>{rule.id}</code>
                        </span>
                        <Chip value={rule.severity} />
                      </summary>
                      <div className="case-detail">
                        <p>{rule.description}</p>
                        <p>{rule.recommendation}</p>
                        <Copy
                          value={`realitycheck explain ${rule.id}`}
                          title="Copy CLI command"
                        />
                      </div>
                    </details>
                  ))}
                </div>
              </Panel>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
