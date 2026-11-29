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
  if (!path.isIdentifier()) return path;
  const binding = path.scope.getBinding(path.node.name);
  if (!binding?.constant) return undefined;
  if (binding.path.isFunctionDeclaration()) return binding.path;
  if (!binding.path.isVariableDeclarator() || binding.kind !== "const")
    return undefined;
  return binding.path.get("init") as NodePath;
}
