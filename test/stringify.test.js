import test from 'ava';

import { parse } from '../lib/index.js';
import { nodeToString } from './helpers/node-to-string.js';

const run = (less) => {
  const root = parse(less);
  return nodeToString(root);
};

const setRawValue = (node, prop, value, raw) => {
  node[prop] = value;
  node.raws[prop].value = value;
  node.raws[prop].raw = raw;
};

test('inline comment', (t) => {
  const result = run('// comment\na {}');
  t.is(result, '// comment\na {}');
});

test('inline comment in the end of file', (t) => {
  const result = run('// comment');
  t.is(result, '// comment');
});

test('mixin without body', async (t) => {
  const less = '.selector:extend(.f, .g)  {&:extend(.a);}';
  const result = run(less);
  t.is(result, less);
});

test('mixins', (t) => {
  const less = '.foo (@bar; @baz...) { border: baz; }';
  const result = run(less);
  t.is(result, less);
});

test('mixin without body. #2', async (t) => {
  const less = '.mix() {color: red} .selector {.mix()}';
  const result = run(less);
  t.is(result, less);
});

test('mixin without body. #3', async (t) => {
  const less = `
  .container {
      .mixin-1();
      .mixin-2;
      .mixin-3 (@width: 100px) {
          width: @width;
      }
  }

  .rotation(@deg:5deg){
    .transform(rotate(@deg));
  }
`;

  const result = run(less);
  t.is(result, less);
});

test('mixin with !important', async (t) => {
  const less = '.foo { .mix() ! important; }';
  const result = run(less);
  t.is(result, less);
});

test('at-rule with interpolated params (#180)', (t) => {
  const less = '@media @{mq-xs} and (min-width: 5px) { .a { color: red } }';
  const result = run(less);
  t.is(result, less);
});

test('preserves inline comments when `raws.*.raw` is edited', (t) => {
  const root = parse(
    'a, // first\nb, // second\nc { color: red // comment\n blue; }\n@media screen, // comment\n print {}',
  );
  const [rule, atRule] = root.nodes;
  const declaration = rule.first;

  setRawValue(
    rule,
    'selector',
    'd, \nb, \nc',
    'd, /* first*/\nb, /* second*/\nc',
  );
  setRawValue(
    declaration,
    'value',
    'green \n blue',
    'green /* comment*/\n blue',
  );
  setRawValue(atRule, 'params', 'all, \n print', 'all, /* comment*/\n print');

  t.is(
    nodeToString(root),
    'd, // first\nb, // second\nc { color: green // comment\n blue; }\n@media all, // comment\n print {}',
  );
});

test('preserves inline comments when params are set with them as block comments', (t) => {
  const root = parse(
    '@media (min-width: 1px), // comment\n (max-width: 2px) {}',
  );

  root.first.params = '(width >= 1px), /* comment*/\n (width <= 2px)';

  t.is(
    nodeToString(root),
    '@media (width >= 1px), // comment\n (width <= 2px) {}',
  );
});

test('preserves inline comments with `*/` and `/*` when `raws.*.raw` is edited', (t) => {
  const root = parse('a, // */ comment /*\nb {}');

  setRawValue(root.first, 'selector', 'c, \nb', 'c, /* *//* comment *//**/\nb');

  t.is(nodeToString(root), 'c, // */ comment /*\nb {}');
});

test('preserves a string and a block comment that have the same text as an inline comment', (t) => {
  const less =
    'a { content: "/* comment*/" /* comment*/ // comment\n "/* comment*/"; }';
  const root = parse(less);

  t.is(nodeToString(root), less);

  setRawValue(
    root.first.first,
    'value',
    '"/* comment*/"  \n "/* other*/"',
    '"/* comment*/" /* comment*/ /* comment*/\n "/* other*/"',
  );

  t.is(
    nodeToString(root),
    'a { content: "/* comment*/" /* comment*/ // comment\n "/* other*/"; }',
  );
});

test('prints unedited inline comments as parsed when a block comment has the same text', (t) => {
  const less =
    'a /* comment*/\n, // comment\nb { color: red /* comment*/\n // comment\n blue; }\n@media screen /* comment*/\n, // comment\n print {}';

  t.is(run(less), less);
});

test('adds a newline after an inline comment that is no longer at the end of its line', (t) => {
  const root = parse(
    'a, // comment\nb {}\n@media screen, // comment\n print {}',
  );
  const [rule, atRule] = root.nodes;

  setRawValue(rule, 'selector', 'a,  b', 'a, /* comment*/ b');
  atRule.params = 'screen, /* comment*/ print';

  t.is(
    nodeToString(root),
    'a, // comment\n b {}\n@media screen, // comment\n print {}',
  );
});

test('adds a newline after an inline comment at the end of a selector or value', (t) => {
  const root = parse('a, // comment\nb {}\nc { color: red // comment\n; }');
  const [rule, otherRule] = root.nodes;

  setRawValue(rule, 'selector', 'b, a ', 'b, a /* comment*/');
  setRawValue(otherRule.first, 'value', 'red ', 'red /* comment*/');

  t.is(
    nodeToString(root),
    'b, a // comment\n {}\nc { color: red // comment\n; }',
  );
});
