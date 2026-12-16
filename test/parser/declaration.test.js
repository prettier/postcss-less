import test from 'ava';

import { parse } from '../../lib/index.js';
import { nodeToString } from '../helpers/node-to-string.js';

test('should allow case-insensitive !important (#89)', (t) => {
  const less = 'a{k: v !IMPORTANT;}';
  const root = parse(less);
  const node = root.first.first;

  t.is(node.value, 'v');
  t.true(node.important);
  t.is(nodeToString(root), less);
});

test('should parse a merge declaration with a space before `+_` (#160)', (t) => {
  const less = ".test1\n{\n  rule +_: 'value';\n}\n";
  const root = parse(less);
  const node = root.first.first;

  t.is(node.prop, 'rule');
  t.is(node.value, "'value'");
  t.is(node.raws.between, ' +_: ');
  t.is(nodeToString(root), less);
});

test('should parse a merge declaration with spaces around `+_` (#160)', (t) => {
  const less = "a{rule  +_ : 'value';}";
  const root = parse(less);
  const node = root.first.first;

  t.is(node.prop, 'rule');
  t.is(node.value, "'value'");
  t.is(node.raws.between, '  +_ : ');
  t.is(nodeToString(root), less);
});

test('should still parse a merge declaration without spaces', (t) => {
  const less = "a{rule+_: 'value';}";
  const root = parse(less);
  const node = root.first.first;

  t.is(node.prop, 'rule+_');
  t.is(nodeToString(root), less);
});

test('should still throw on a stray `+_` that is not followed by a colon', (t) => {
  t.throws(() => parse('a{rule +_ value;}'), { name: 'CssSyntaxError' });
  t.throws(() => parse('a{+_}'), { name: 'CssSyntaxError' });
});
