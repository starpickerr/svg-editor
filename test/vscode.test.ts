import test from 'node:test';
import assert from 'node:assert/strict';
import { SvgOutlineParser } from '../vscode-extension/src/SvgOutlineParser.js';

test('SVG outline preserves nesting, unnamed elements and exact source ranges after edits', () => {
  const parser = new SvgOutlineParser();
  const xml = '<svg>\n<g id="outer"><g id="inner"><rect id="r" title="a > b"/></g><text>hello</text></g>\n</svg>';
  const root = parser.parse(xml)[0]!; const group = root.children[0]!;
  assert.equal(root.name, 'svg'); assert.equal(root.end, xml.length);
  assert.equal(group.name, 'g#outer'); assert.equal(group.children[0]!.name, 'g#inner');
  const rect = group.children[0]!.children[0]!;
  assert.equal(xml.slice(rect.start, rect.end), '<rect id="r" title="a > b"/>');
  assert.equal(group.children[1]!.name, 'text');
  assert.equal(parser.parse(xml.replace('id="r"', 'id="changed"'))[0]!.children[0]!.children[0]!.children[0]!.name, 'rect#changed');
  assert.deepEqual(parser.parse('<svg><g>'), []);
  assert.deepEqual(parser.parse('<svg><g></svg>'), []);
  assert.equal(parser.parse('<svg><!-- <g/> --><text><![CDATA[</svg>]]></text></svg>')[0]!.children.length, 1);
});
