import { resolveBinding, t, visitSource } from "@realitycheck/parser";
import type {
  NodePath,
  TraverseOptions,
  parseSource,
} from "@realitycheck/parser";
import type {
  Confidence,
  Finding,
  FindingStatus,
  Framework,
  Severity,
} from "@realitycheck/shared";

export interface AnalysisContext {
  file: string;
  source: string;
  framework: Framework;
  options: Readonly<Record<string, unknown>>;
  visit(visitors: TraverseOptions): void;
  report(
    node: t.Node,
    message: string,
    confidence?: Confidence,
    status?: FindingStatus,
  ): void;
}
export interface DetectionRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  frameworks?: readonly Framework[];
  recommendation: string;
  analyze(context: AnalysisContext): void;
}
export function defineRule(rule: DetectionRule): DetectionRule {
  return rule;
}

export function runRule(
  rule: DetectionRule,
  input: Omit<AnalysisContext, "visit" | "report">,
  ast: ReturnType<typeof parseSource>,
  severity = rule.severity,
): Finding[] {
  const findings: Finding[] = [];
  rule.analyze({
    ...input,
    visit: (visitors) => visitSource(ast, visitors),
    report(node, message, confidence = "high", status = "suspected") {
      const line = node.loc?.start.line;
      const column = node.loc ? node.loc.start.column + 1 : undefined;
      findings.push({
        id: `${rule.id}:${input.file}:${line ?? 0}:${column ?? 0}`,
        ruleId: rule.id,
        title: rule.name,
        description: rule.description,
        severity,
        confidence,
        status,
        file: input.file,
        ...(line === undefined ? {} : { line }),
        ...(column === undefined ? {} : { column }),
        evidence: [{ kind: "ast", message }],
        recommendation: rule.recommendation,
      });
    },
  });
  return findings;
}

function jsxValue(
  path: NodePath<t.JSXAttribute>,
):
  | NodePath<
      t.Expression | t.JSXEmptyExpression | t.StringLiteral | null | undefined
    >
  | undefined {
  const value = path.get("value");
  return value.isJSXExpressionContainer()
    ? value.get("expression")
    : value.isStringLiteral()
      ? value
      : undefined;
}

const emptyHandler = defineRule({
  id: "RC001",
  name: "Empty event handler",
  description:
    "An interactive element is wired to a callback with no statements.",
  severity: "high",
  recommendation:
    "Connect the event to its intended operation or remove the inactive control.",
  analyze({ visit, report }) {
    visit({
      JSXAttribute(path) {
        const { name } = path.node;
        if (!path.parentPath.isJSXOpeningElement()) return;
        const element = path.parentPath.node.name;
        if (
          !t.isJSXIdentifier(name) ||
          !/^on(?:Click|Change|Input|Submit|KeyDown|Press)$/.test(name.name)
        )
          return;
        if (
          !t.isJSXIdentifier(element) ||
          (!/^[A-Z]/.test(element.name) &&
            !/^(button|a|input|select|textarea|form|summary|div|span)$/.test(
              element.name,
            ))
        )
          return;
        const attributes = path.parentPath.node.attributes;
        const later = attributes.slice(attributes.indexOf(path.node) + 1);
        if (
          later.some(
            (attribute) =>
              t.isJSXSpreadAttribute(attribute) ||
              (t.isJSXAttribute(attribute) &&
                t.isJSXIdentifier(attribute.name, { name: name.name })),
          )
        )
          return;

        const value = jsxValue(path);
        const handler = value && resolveBinding(value);
        if (
          handler?.isFunction() &&
          handler.node.params.every((parameter) => t.isIdentifier(parameter)) &&
          t.isBlockStatement(handler.node.body) &&
          handler.node.body.body.length === 0 &&
          handler.node.body.directives.length === 0
        ) {
          report(
            path.node,
            `${name.name} resolves to a callback with an empty body.`,
            "high",
            "confirmed",
          );
        }
      },
    });
  },
});

function isStaticData(node: t.Node | null | undefined): boolean {
  if (
    t.isStringLiteral(node) ||
    t.isNumericLiteral(node) ||
    t.isBooleanLiteral(node) ||
    t.isNullLiteral(node)
  )
    return true;
  if (t.isArrayExpression(node)) {
    return node.elements.length > 0 && node.elements.every(isStaticData);
  }
  return (
    t.isObjectExpression(node) &&
    node.properties.length > 0 &&
    node.properties.every(
      (property) =>
        t.isObjectProperty(property) &&
        !property.computed &&
        isStaticData(property.value),
    )
  );
}

const hardcodedData = defineRule({
  id: "RC002",
  name: "Suspicious hardcoded dynamic data",
  description:
    "Dashboard-like JSX renders a locally declared analytics literal.",
  severity: "medium",
  recommendation:
    "Connect the metric to its data source or identify it as sample data in the UI.",
  analyze({ visit, report }) {
    visit({
      JSXExpressionContainer(path) {
        if (
          !path.parentPath.isJSXElement() ||
          !path.parentPath.node.children.includes(path.node)
        )
          return;
        const expression = path.get("expression");
        const callee = expression.isCallExpression()
          ? expression.get("callee")
          : undefined;
        const metric =
          callee?.isMemberExpression() &&
          !callee.node.computed &&
          t.isIdentifier(callee.node.property, { name: "map" })
            ? callee.get("object")
            : expression;
        if (
          !metric.isIdentifier() ||
          !/^(revenue|userCount|totalUsers|activeUsers|transactionCount|totalSales|monthlyRevenue|transactions|metrics|analytics)$/i.test(
            metric.node.name,
          )
        )
          return;
        const value = resolveBinding(metric);
        if (
          value &&
          (value.isNumericLiteral() ||
            ((value.isArrayExpression() || value.isObjectExpression()) &&
              isStaticData(value.node)))
        ) {
          report(
            path.node,
            "The analytics identifier resolves to a literal initializer in this file.",
            "medium",
          );
        }
      },
    });
  },
});

const placeholderNavigation = defineRule({
  id: "RC005",
  name: "Placeholder navigation",
  description: "A JSX link uses an empty or bare-fragment destination.",
  severity: "medium",
  recommendation:
    "Provide a real destination or use a button for an in-page action.",
  analyze({ visit, report }) {
    visit({
      JSXAttribute(path) {
        const { name } = path.node;
        if (!path.parentPath.isJSXOpeningElement()) return;
        const element = path.parentPath.node;
        if (
          !t.isJSXIdentifier(name, { name: "href" }) ||
          !t.isJSXIdentifier(element.name) ||
          !["a", "Link"].includes(element.name.name)
        )
          return;
        if (
          element.attributes.some(
            (attr) =>
              t.isJSXSpreadAttribute(attr) ||
              (t.isJSXAttribute(attr) &&
                t.isJSXIdentifier(attr.name, { name: "onClick" })),
          )
        )
          return;
        const value = jsxValue(path);
        const destination = value && resolveBinding(value);
        if (
          destination?.isStringLiteral() &&
          ["", "#"].includes(destination.node.value.trim())
        ) {
          report(
            path.node,
            "The resolved href is empty or a bare fragment and no click handler is declared.",
            "high",
          );
        }
      },
    });
  },
});

const silentFailure = defineRule({
  id: "RC008",
  name: "Silent failure",
  description: "An exception is swallowed by an empty catch block.",
  severity: "medium",
  recommendation:
    "Propagate the error, recover explicitly, or document intentional suppression.",
  analyze({ visit, report, source }) {
    visit({
      CatchClause(path) {
        const { body } = path.node;
        if (body.body.length || body.directives.length) return;
        const text = source.slice(body.start ?? 0, body.end ?? 0);
        const comments = [body.innerComments, path.node.leadingComments]
          .flat()
          .filter(Boolean);
        if (
          [text, ...comments.map((comment) => comment?.value ?? "")].some(
            (value) =>
              /\b(?:intentional(?:ly)?|best[- ]effort|expected error|ignore[ds]? because)\b/i.test(
                value,
              ),
          )
        )
          return;
        report(
          path.node,
          "The catch body has no statements or documented suppression.",
        );
      },
    });
  },
});

const businessStub = defineRule({
  id: "RC010",
  name: "Placeholder business logic",
  description:
    "A function unconditionally throws an explicit implementation placeholder.",
  severity: "high",
  recommendation:
    "Implement the operation or expose its unavailable state to callers.",
  analyze({ visit, report }) {
    visit({
      Function(path) {
        const body = path.node.body;
        if (!t.isBlockStatement(body) || body.body.length !== 1) return;
        const statement = body.body[0];
        if (
          !t.isThrowStatement(statement) ||
          !t.isNewExpression(statement.argument)
        )
          return;
        const { callee, arguments: args } = statement.argument;
        if (
          t.isIdentifier(callee, { name: "Error" }) &&
          !path.scope.getBinding("Error") &&
          t.isStringLiteral(args[0]) &&
          /^(?:not implemented|unimplemented|todo: implement)(?:\b|$)/i.test(
            args[0].value.trim(),
          )
        ) {
          report(
            statement,
            "The function body unconditionally throws an explicit implementation-placeholder exception.",
            "high",
            "confirmed",
          );
        }
      },
    });
  },
});

export const rules = [
  emptyHandler,
  hardcodedData,
  placeholderNavigation,
  silentFailure,
  businessStub,
] as const;
