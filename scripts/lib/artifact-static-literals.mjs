import ts from 'typescript';

const uiSource = 'packages/ui/src/';
const surfaceFields = ['tone', 'elevation', 'padding', 'radius'];

function unwrap(node) {
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    node = node.expression;
  }
  return node;
}

function isLiteral(node) {
  return (
    ts.isStringLiteralLike(node) ||
    ts.isNumericLiteral(node) ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword ||
    node.kind === ts.SyntaxKind.NullKeyword
  );
}

function objectFields(node, readSpread) {
  if (!node || !ts.isObjectLiteralExpression(node)) {
    return undefined;
  }
  const fields = new Map();
  for (const property of node.properties) {
    if (ts.isSpreadAssignment(property)) {
      const entries = readSpread?.(property.expression);
      if (!entries) {
        return undefined;
      }
      for (const [key, field] of entries) {
        fields.set(key, field);
      }
    } else {
      if (!ts.isPropertyAssignment(property)) {
        return undefined;
      }
      const { name, initializer } = property;
      const value = unwrap(initializer);
      // Computed names, accessors and the special prototype setter are not plain data fields.
      if (!(ts.isIdentifier(name) || ts.isStringLiteral(name)) || name.text === '__proto__' || !isLiteral(value)) {
        return undefined;
      }
      fields.set(name.text, `${name.getText()}: ${value.getText()}`);
    }
  }
  return fields;
}

/** Resolve only named imports of top-level const literals from UI lib source. Never evaluate expressions. */
export function createUiLibLiteralResolver(checker, pathOf) {
  const inUiLib = (source) =>
    source && !source.isDeclarationFile && pathOf(source.fileName).startsWith(`${uiSource}lib/`);

  function initializer(node) {
    const reference = unwrap(node);
    if (!ts.isIdentifier(reference) || !pathOf(reference.getSourceFile().fileName).startsWith(uiSource)) {
      return undefined;
    }
    const symbol = checker.getSymbolAtLocation(reference);
    if (!symbol || !(symbol.flags & ts.SymbolFlags.Alias)) {
      return undefined;
    }
    const specifier = symbol.declarations?.find(ts.isImportSpecifier);
    const clause = specifier?.parent.parent;
    if (!specifier || specifier.isTypeOnly || clause.isTypeOnly) {
      return undefined;
    }
    const imported = checker.getSymbolAtLocation(clause.parent.moduleSpecifier)?.declarations?.find(ts.isSourceFile);
    if (!inUiLib(imported)) {
      return undefined;
    }
    const declaration = checker.getAliasedSymbol(symbol).valueDeclaration;
    if (
      !declaration ||
      !ts.isVariableDeclaration(declaration) ||
      !declaration.initializer ||
      !ts.isVariableStatement(declaration.parent.parent) ||
      !ts.isSourceFile(declaration.parent.parent.parent) ||
      !(declaration.parent.flags & ts.NodeFlags.Const) ||
      !inUiLib(declaration.getSourceFile())
    ) {
      return undefined;
    }
    return unwrap(declaration.initializer);
  }

  function classListFromLib(node) {
    const value = initializer(node);
    return value && ts.isStringLiteralLike(value) ? value.text : undefined;
  }

  const recipe = (node) => objectFields(initializer(node));

  function surfaceArgument(node) {
    const value = unwrap(node);
    const fields =
      ts.isObjectLiteralExpression(value) && value.properties.some(ts.isSpreadAssignment)
        ? objectFields(value, recipe)
        : recipe(value);
    if (!fields) {
      return node.getText();
    }
    // Keep the established argument order while preserving last-write-wins spread semantics.
    const keys = new Set([...surfaceFields, ...fields.keys()]);
    const printed = [...keys].flatMap((key) => fields.get(key) ?? []);
    return printed.length ? `{ ${printed.join(', ')} }` : '{}';
  }

  return { classListFromLib, surfaceArgument };
}
