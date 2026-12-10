import test from 'ava';
import { outdent } from 'outdent';
import AtRule from 'postcss/lib/at-rule';

import { parse } from '../../lib/index.js';
import { nodeToString } from '../helpers/node-to-string.js';

test('preserves at-rules with inline comments before a colon', (t) => {
  for (const [less, afterName] of [
    ['@foo // comment\n: red;', ' // comment\n'],
    ['@foo // first\n // second\n: red;', ' // first\n // second\n'],
    ["@foo // it's; { not closed\n: red;", " // it's; { not closed\n"],
  ]) {
    const root = parse(less);
    const node = root.first;

    t.is(node.type, 'atrule');
    t.is(node.name, 'foo');
    t.is(node.variable, undefined);
    t.is(node.value, undefined);
    t.is(node.params, ': red');
    t.deepEqual(node.raws, { before: '', between: '', afterName });
    t.is(nodeToString(root), less);
  }
});

test('stores at-rule inline comments in raws and removes them from params', (t) => {
  for (const [less, params, raws] of [
    [
      '@media // comment\n screen {}',
      'screen',
      { before: '', between: ' ', afterName: ' // comment\n ', after: '' },
    ],
    [
      '@media screen // comment\n{}',
      'screen',
      { before: '', between: ' // comment\n', afterName: ' ', after: '' },
    ],
    [
      '@media screen, // comment\n print {}',
      'screen, \n print',
      {
        before: '',
        between: ' ',
        afterName: ' ',
        params: {
          value: 'screen, \n print',
          raw: 'screen, /* comment*/\n print',
          less: 'screen, // comment\n print',
        },
        after: '',
      },
    ],
  ]) {
    const root = parse(less);
    const node = root.first;

    t.is(node.params, params);
    t.deepEqual(node.raws, raws);
    t.is(nodeToString(root), less);
  }
});

test('numeric', (t) => {
  const less = '@var: 1;';
  const root = parse(less);
  const { first } = root;

  t.true(first instanceof AtRule);
  t.is(first.name, 'var');
  t.is(first.value, '1');
  t.is(nodeToString(root), less);
});

test('@pageXxx like variable but not @page selector', (t) => {
  let less = '@pageWidth: "test";';
  let root = parse(less);
  let { first } = root;

  t.is(first.name, 'pageWidth');
  t.is(first.value, '"test"');
  t.is(nodeToString(root), less);

  less = '@page-width: "test";';
  root = parse(less);
  ({ first } = root);

  t.is(first.name, 'page-width');
  t.is(first.value, '"test"');
  t.is(nodeToString(root), less);
});

test('string values', (t) => {
  const less = '@var: "test";';
  const root = parse(less);
  const { first } = root;

  t.is(first.name, 'var');
  t.is(first.value, '"test"');
  t.is(nodeToString(root), less);
});

test('mixed variables', (t) => {
  const propValue = '(   \n( ((@line-height))) * (@lines-to-show) )em';
  const less = `h1 { max-height: ${propValue}; }`;
  const root = parse(less);
  const { first } = root;

  t.is(first.selector, 'h1');
  t.is(first.first.prop, 'max-height');
  t.is(first.first.value, propValue);
  t.is(nodeToString(root), less);
});

test('color (hash) variables', (t) => {
  const less = '@var: #fff;';
  const root = parse(less);
  const { first } = root;

  t.is(first.name, 'var');
  t.is(first.value, '#fff');
  t.is(nodeToString(root), less);
});

test('multiline position (#108)', (t) => {
  const less = `@var: '
foo
bar
';
`;
  const root = parse(less);
  const { first } = root;

  t.is(first.name, 'var');
  t.is(first.value, `'\nfoo\nbar\n'`);
  t.is(first.source.end.line, 4);
  t.is(nodeToString(root), less);
});

test('preserves inline comments in variable values and respects edits', (t) => {
  for (const less of [
    '@list: a, // comment\n b;',
    '@list:\ta, // comment\n b;',
    '@list: a /* comment */ b;',
  ]) {
    const root = parse(less);
    const value = less.match(/:\s*(.*);/s)[1];

    t.is(root.first.value, value);
    t.is(root.first.params, value);
    t.is(nodeToString(root), less);

    root.first.value = 'changed';
    t.is(nodeToString(root), less.replace(value, 'changed'));
  }
});

test('preserves leading comments in variable values', (t) => {
  const value = outdent`
    // Fruit
    apple,
    banana,
    cherry,
    // Vegetables
    carrot,
    potato
  `;
  const less = `@items: ${value};`;
  const root = parse(less);

  t.is(root.first.value, value);
  t.is(root.first.params, value);
  t.is(nodeToString(root), less);

  root.first.value = 'changed';
  t.is(nodeToString(root), '@items: changed;');
});

test('preserves leading block and comment-only variable values', (t) => {
  for (const [less, value] of [
    [
      '@item: /* first */ // second\n  apple;',
      '/* first */ // second\n  apple',
    ],
    ['@item: /* only */ ;', '/* only */ '],
    ['@item: // only\n;', '// only\n'],
  ]) {
    const root = parse(less);
    t.is(root.first.value, value);
    t.is(root.first.params, value);
    t.is(nodeToString(root), less);
  }
});
