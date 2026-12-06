import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'

it('uses shared components for visible form controls', () => {
  const violations: string[] = []

  function inspect(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) {
        inspect(path)
      } else if (path.endsWith('.tsx')) {
        const source = ts.createSourceFile(
          path,
          readFileSync(path, 'utf8'),
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX,
        )
        function visit(node: ts.Node) {
          if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            const tag = node.tagName.getText(source)
            const type = node.attributes.properties.find(
              (prop) => ts.isJsxAttribute(prop) && prop.name.getText(source) === 'type',
            )
            const kind =
              type &&
              ts.isJsxAttribute(type) &&
              type.initializer &&
              ts.isStringLiteral(type.initializer)
                ? type.initializer.text
                : undefined
            if (
              ['select', 'textarea', 'label'].includes(tag) ||
              (tag === 'input' && kind !== 'hidden') ||
              (tag === 'Input' &&
                ['date', 'datetime-local', 'checkbox', 'radio'].includes(kind ?? ''))
            ) {
              violations.push(
                `${path}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} <${tag}>`,
              )
            }
          }
          ts.forEachChild(node, visit)
        }
        visit(source)
      }
    }
  }

  for (const directory of [
    'src/app',
    'src/features',
    'src/components/shared',
    'src/components/layout',
  ])
    inspect(directory)
  expect(violations).toEqual([])
})
