import { readFileSync } from 'fs';
import path from 'path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Each part of the page (selection, dragging, the camera...) declares, on its
 * `readonly page` member, the type of page it works with: `Pick<Page, ...>`, or
 * an interface that narrows member by member (`NoteDragging`). The compiler
 * rejects a part that uses what it did not declare. This spec rejects the
 * opposite, and reads the code as syntax (not text), so `page.x`,
 * `page['x']` and `const { x } = page` count alike:
 *
 * - a part declares only what it uses, at the page's level and one level
 *   down (`page.selection.add` for a declared `Pick<PageSelection, 'add'>`);
 * - the parts do not depend on each other in a circle;
 * - a part does not hand the whole page to someone else, which would make its
 *   declaration a lie.
 */
const canvas = path.resolve(__dirname, '../src/features/canvas');

const sources = new Map<string, ts.SourceFile>();

function parse(file: string): ts.SourceFile {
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

const page = parse('page.ts');

/** property of the page -> file of its class */
const parts = new Map<string, string>();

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
const sharing: Record<string, string[]> = {
  collab: ['collab/presence.ts', 'collab/websocket.ts'],
};

/** A declared member, and the members of it that are declared (if narrowed). */
type Declared = Map<string, Set<string> | null>;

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
function membersOf(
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

interface Usage {
  /** member of the page -> members of it that were used */
  members: Map<string, Set<string>>;
  /** `page` handed on whole, or looked up with a computed key */
  escapes: string[];
}

/** Every use of `page` in a file: `page.a.b`, `this.page.a`, `page['a']`... */
function usageIn(file: string): Usage {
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

const declared = new Map<string, Declared>();
const used = new Map<string, Usage>();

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

function cycles(): string[][] {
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

describe('the notes and arrows', () => {
  it('declare in ElemPage exactly what they use of the page', () => {
    const source = parse('elems/elem.ts');
    const alias = source.statements.find(
      (s): s is ts.TypeAliasDeclaration =>
        ts.isTypeAliasDeclaration(s) && s.name.text === 'ElemPage',
    )!;
    const names = new Set(membersOf(alias.type)!.keys());

    const uses = new Set<string>();

    for (const file of [
      'elems/elem.ts',
      'notes/note.ts',
      'notes/note-style.ts',
      'arrows/arrow.ts',
      'arrows/arrow-style.ts',
    ]) {
      usageIn(file).members.forEach((_, member) => uses.add(member));
    }

    // The views are Vue files: read as text
    for (const file of ['notes/DisplayNote.vue', 'arrows/DisplayArrow.vue']) {
      const text = readFileSync(path.join(canvas, file), 'utf8');

      for (const m of text.matchAll(/\bpage\.([A-Za-z_]\w*)/g)) {
        uses.add(m[1]);
      }
    }

    expect(names.size).toBeGreaterThan(10);
    expect([...names].filter((n) => !uses.has(n))).toEqual([]);
  });
});

describe('the parts of a page', () => {
  it('finds them', () => {
    expect(parts.size).toBeGreaterThan(20);
    expect(declared.size).toBeGreaterThan(15);
  });

  it('declare what they use, no more and no less', () => {
    for (const [prop, names] of declared) {
      const usage = used.get(prop)!;

      expect({
        prop,
        extra: [...names.keys()].filter((n) => !usage.members.has(n)),
        extraInner: [...names]
          .filter(([, inner]) => inner != null)
          .flatMap(([member, inner]) =>
            [...inner!]
              .filter((i) => !usage.members.get(member)?.has(i))
              .map((i) => `${member}.${i}`),
          ),
      }).toEqual({ prop, extra: [], extraInner: [] });
    }
  });

  it('keep the page to themselves', () => {
    expect(
      [...used].map(([prop, usage]) => ({ prop, escapes: usage.escapes })),
    ).toEqual([...used.keys()].map((prop) => ({ prop, escapes: [] })));
  });

  it('do not depend on each other in a circle', () => {
    expect(cycles()).toEqual([]);
  });
});
