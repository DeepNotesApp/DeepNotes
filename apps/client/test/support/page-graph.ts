import { readFileSync } from 'fs';
import path from 'path';
import ts from 'typescript';

/** What the architecture specs know about how the page's parts depend on it (read as syntax). */
export const canvas = path.resolve(__dirname, '../../src/features/canvas');

const sources = new Map<string, ts.SourceFile>();

export function parse(file: string): ts.SourceFile {
  let source = sources.get(file);

  if (source == null) {
    source = ts.createSourceFile(
      file,
      readFileSync(path.join(canvas, file), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );

    sources.set(file, source);
  }

  return source;
}

export const page = parse('page.ts');

/** property of the page -> file of its class */
export const parts = new Map<string, string>();

{
  const classFiles = new Map<string, string>();

  for (const statement of page.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text.startsWith('./') &&
      statement.importClause?.namedBindings != null &&
      ts.isNamedImports(statement.importClause.namedBindings)
    ) {
      for (const element of statement.importClause.namedBindings.elements) {
        classFiles.set(
          element.name.text,
          `${statement.moduleSpecifier.text.slice(2)}.ts`,
        );
      }
    }
  }

  const visit = (node: ts.Node) => {
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.expression.kind === ts.SyntaxKind.ThisKeyword &&
      ts.isNewExpression(node.right) &&
      ts.isIdentifier(node.right.expression)
    ) {
      const file = classFiles.get(node.right.expression.text);

      if (file != null) {
        parts.set(node.left.name.text, file);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(page);
}

/** Files that share a part's page type besides the one that declares it. */
export const sharing: Record<string, string[]> = {
  collab: ['collab/presence.ts', 'collab/websocket.ts'],
};

/** A declared member, and the members of it that are declared (if narrowed). */
export type Declared = Map<string, Set<string> | null>;

const literalKeys = (node: ts.TypeNode): Set<string> | null => {
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) {
    return new Set([node.literal.text]);
  }

  if (ts.isUnionTypeNode(node)) {
    const keys = new Set<string>();

    for (const member of node.types) {
      const inner = literalKeys(member);

      if (inner == null) {
        return null;
      }

      inner.forEach((key) => keys.add(key));
    }

    return keys;
  }

  return null;
};

/** The members a type spells out: `Pick<X, 'a' | 'b'>` or `{ a: ..., b: ... }`. */
export function membersOf(
  node: ts.TypeNode | undefined,
): Map<string, ts.TypeNode | undefined> | null {
  if (node == null) {
    return null;
  }

  if (
    ts.isTypeReferenceNode(node) &&
    ts.isIdentifier(node.typeName) &&
    node.typeName.text === 'Pick' &&
    node.typeArguments?.length === 2
  ) {
    const keys = literalKeys(node.typeArguments[1]);

    return keys == null
      ? null
      : new Map([...keys].map((key) => [key, undefined]));
  }

  if (ts.isTypeLiteralNode(node)) {
    return new Map(
      node.members
        .filter(ts.isPropertySignature)
        .map((member) => [member.name.getText(), member.type]),
    );
  }

  return null;
}

/** Follows `type A = B` and `interface A`, within one file. */
function resolve(
  file: ts.SourceFile,
  node: ts.TypeNode,
): Map<string, ts.TypeNode | undefined> | null {
  if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
    const name = node.typeName.text;

    for (const statement of file.statements) {
      if (
        ts.isTypeAliasDeclaration(statement) &&
        statement.name.text === name
      ) {
        return resolve(file, statement.type) ?? membersOf(statement.type);
      }

      if (
        ts.isInterfaceDeclaration(statement) &&
        statement.name.text === name
      ) {
        return new Map(
          statement.members
            .filter(ts.isPropertySignature)
            .map((member) => [member.name.getText(), member.type]),
        );
      }
    }
  }

  return membersOf(node);
}

function declaredBy(file: string): Declared | undefined {
  const source = parse(file);
  let found: Declared | undefined;

  const visit = (node: ts.Node) => {
    if (
      found == null &&
      ts.isPropertyDeclaration(node) &&
      node.name.getText() === 'page' &&
      node.type != null
    ) {
      const members = resolve(source, node.type);

      if (members != null) {
        found = new Map(
          [...members].map(([key, type]) => {
            const inner = membersOf(type);

            return [key, inner == null ? null : new Set(inner.keys())];
          }),
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(source);

  return found;
}

export interface Usage {
  /** member of the page -> members of it that were used */
  members: Map<string, Set<string>>;
  /** `page` handed on whole, or looked up with a computed key */
  escapes: string[];
}

/** Every use of `page` in a file: `page.a.b`, `this.page.a`, `page['a']`... */
export function usageIn(file: string): Usage {
  const usage: Usage = { members: new Map(), escapes: [] };

  /**
   * `this.page`, the constructor's `input.page`, or the variable `page` (not a
   * name that merely says "page")
   */
  const isPage = (node: ts.Node): boolean => {
    if (ts.isPropertyAccessExpression(node)) {
      return (
        node.name.text === 'page' &&
        (node.expression.kind === ts.SyntaxKind.ThisKeyword ||
          (ts.isIdentifier(node.expression) &&
            node.expression.text === 'input'))
      );
    }

    if (!ts.isIdentifier(node) || node.text !== 'page') {
      return false;
    }

    const parent = node.parent;

    return !(
      (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
      (ts.isPropertyAssignment(parent) && parent.name === node) ||
      (ts.isPropertyDeclaration(parent) && parent.name === node) ||
      (ts.isPropertySignature(parent) && parent.name === node) ||
      (ts.isParameter(parent) && parent.name === node) ||
      ts.isTypeReferenceNode(parent) ||
      ts.isBindingElement(parent)
    );
  };

  const keyOf = (node: ts.Node): string | undefined =>
    ts.isPropertyAccessExpression(node)
      ? node.name.text
      : ts.isElementAccessExpression(node) &&
        ts.isStringLiteralLike(node.argumentExpression)
      ? node.argumentExpression.text
      : undefined;

  const isAccess = (
    node: ts.Node,
  ): node is ts.PropertyAccessExpression | ts.ElementAccessExpression =>
    ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node);

  const add = (member: string, inner?: string) => {
    const set = usage.members.get(member) ?? new Set<string>();

    if (inner != null) {
      set.add(inner);
    }

    usage.members.set(member, set);
  };

  const visit = (node: ts.Node) => {
    if (isPage(node)) {
      const parent = node.parent;

      if (isAccess(parent) && parent.expression === node) {
        const member = keyOf(parent);

        if (member == null) {
          usage.escapes.push(parent.getText());
        } else {
          const outer = parent.parent;

          add(
            member,
            isAccess(outer) && outer.expression === parent
              ? keyOf(outer)
              : undefined,
          );
        }
      } else if (
        ts.isVariableDeclaration(parent) &&
        parent.initializer === node &&
        ts.isObjectBindingPattern(parent.name)
      ) {
        for (const element of parent.name.elements) {
          add((element.propertyName ?? element.name).getText());
        }
      } else if (
        // `this.page = input.page`: keeping the page is not using it
        !(
          ts.isBinaryExpression(parent) &&
          parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          (parent.left === node ||
            (ts.isPropertyAccessExpression(parent.left) &&
              parent.left.name.text === 'page'))
        )
      ) {
        usage.escapes.push(parent.getText().slice(0, 80));
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(parse(file));

  return usage;
}

export const declared = new Map<string, Declared>();
export const used = new Map<string, Usage>();

for (const [prop, file] of parts) {
  const decl = declaredBy(file);

  if (decl == null) {
    continue;
  }

  declared.set(prop, decl);

  const all: Usage = { members: new Map(), escapes: [] };

  for (const f of [file, ...(sharing[prop] ?? [])]) {
    const usage = usageIn(f);

    for (const [member, inner] of usage.members) {
      const set = all.members.get(member) ?? new Set<string>();

      inner.forEach((i) => set.add(i));
      all.members.set(member, set);
    }

    all.escapes.push(...usage.escapes);
  }

  used.set(prop, all);
}

export function cycles(): string[][] {
  const graph = new Map<string, string[]>();

  for (const [prop, deps] of declared) {
    graph.set(
      prop,
      [...deps.keys()].filter((dep) => parts.has(dep) && dep !== prop),
    );
  }

  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const found: string[][] = [];
  let counter = 0;

  const visit = (node: string) => {
    index.set(node, counter);
    low.set(node, counter);
    counter++;
    stack.push(node);
    onStack.add(node);

    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) {
        continue;
      }

      if (!index.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node)!, low.get(next)!));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node)!, index.get(next)!));
      }
    }

    if (low.get(node) === index.get(node)) {
      const group: string[] = [];
      let top: string;

      do {
        top = stack.pop()!;
        onStack.delete(top);
        group.push(top);
      } while (top !== node);

      if (group.length > 1) {
        found.push(group.sort());
      }
    }
  };

  for (const node of graph.keys()) {
    if (!index.has(node)) {
      visit(node);
    }
  }

  return found;
}
