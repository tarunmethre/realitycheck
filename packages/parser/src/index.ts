import type { Node } from "@babel/types";
import { parse } from "@babel/parser";
import babelTraverse from "@babel/traverse";
import type { NodePath, TraverseOptions } from "@babel/traverse";
import { extname } from "node:path";

export * as t from "@babel/types";
export type { NodePath, TraverseOptions } from "@babel/traverse";
type Traverse = typeof import("@babel/traverse").default;
const imported = babelTraverse as unknown as Traverse & { default?: Traverse };
const traverse = imported.default ?? imported;
export { traverse };

export function parseSource(source: string, file: string) {
  const extension = extname(file);
  return parse(source, {
    sourceType: extension === ".cjs" ? "commonjs" : "unambiguous",
    plugins: [
      ...(extension === ".ts" || extension === ".tsx"
        ? ["typescript" as const]
        : []),
      ...(extension === ".ts" ? [] : ["jsx" as const]),
      "decorators-legacy",
    ],
  });
}

export function visitSource(
  ast: ReturnType<typeof parseSource>,
  visitors: TraverseOptions,
) {
  traverse(ast, visitors);
}

export function resolveBinding(
  path: NodePath<Node | null | undefined>,
): NodePath<Node | null | undefined> | undefined {
  const visited = new Set<Node>();
  let current = path;
  for (let depth = 0; depth < 32; depth++) {
    if (
      current.isTSAsExpression() ||
      current.isTSSatisfiesExpression() ||
      current.isTSTypeAssertion() ||
      current.isTSNonNullExpression()
    ) {
      const expression = current.get("expression");
      if (Array.isArray(expression)) return undefined;
      current = expression;
      continue;
    }
    if (!current.isIdentifier()) return current;
    const declaration = current.scope.getBinding(current.node.name);
    if (!declaration?.constant || visited.has(declaration.path.node))
      return undefined;
    visited.add(declaration.path.node);
    if (declaration.path.isFunctionDeclaration()) return declaration.path;
    if (
      !declaration.path.isVariableDeclarator() ||
      declaration.kind !== "const" ||
      !declaration.path.get("id").isIdentifier()
    )
      return undefined;
    const init = declaration.path.get("init");
    if (
      !init.node ||
      init.node.end == null ||
      current.node.start == null ||
      init.node.end > current.node.start
    )
      return undefined;
    current = init;
  }
  return undefined;
}
