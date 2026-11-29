import { expect, test } from "vitest";
import { parseSource } from "../../packages/parser/dist/index.js";
import { rules, runRule } from "../../packages/rules/dist/index.js";

const examples = [
  [
    "RC001",
    "const f = () => {}; <button onClick={f}/>;",
    "import f from './handler'; <button onClick={f}/>;",
  ],
  [
    "RC001",
    "<button onClick={() => {}}/>;",
    'const f = () => {}; function Nested() { const f = () => alert("ok"); return <button onClick={f}/>; }',
  ],
  [
    "RC001",
    "function f() {} <button onClick={f}/>;",
    'let f = () => {}; f = () => alert("ok"); <button onClick={f}/>;',
  ],
  [
    "RC002",
    "const revenue: number = 50; <div>{revenue}</div>;",
    "const revenue = calculate(); const label = 50; <div>{revenue} {label}</div>;",
  ],
  [
    "RC005",
    'const destination = "#"; <a href={destination}/>;',
    '<a href="#details"/>; <a href="#" onClick={go}/>; <a href="" {...props}/>;',
  ],
  [
    "RC008",
    "try { operate(); } catch {}",
    "try { operate(); } catch (error) { console.error(error); } try { operate(); } catch { /* intentionally ignored */ }",
  ],
  [
    "RC010",
    'function nested() { return () => { throw new Error("Not implemented"); }; }',
    'const todo = 4; const work = () => { /* TODO */ }; function fail() { throw new Error("Bad input"); }',
  ],
];

examples.push([
  "RC002",
  "const transactions = [{amount: 50}]; <div>{transactions.map(render)}</div>;",
  "const transactions = [{amount: getBalance()}]; <div>{transactions.map(render)}</div>;",
]);

test.each(examples)(
  "%s distinguishes positive and negative inputs",
  (id, positive, negative) => {
    const rule = rules.find((entry) => entry.id === id)!;
    const inspect = (source: string) =>
      runRule(
        rule,
        { framework: "react", file: "sample.tsx", options: {}, source },
        parseSource(source, "sample.tsx"),
      );
    const findings = inspect(positive!);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      file: "sample.tsx",
      line: 1,
      evidence: [{ kind: "ast" }],
    });
    expect(findings[0]?.recommendation).toBeTruthy();
    expect(inspect(negative!)).toEqual([]);
  },
);

test.each(["js", "jsx", "ts", "tsx", "mjs", "cjs"])("parses .%s", (ext) => {
  expect(parseSource("const item = 42;", `sample.${ext}`).type).toBe("File");
});
