import Stringifier from 'postcss/lib/stringifier';

import tokenize from './less-tokenize.js';

const lineEndPattern = /^[\t ]*[\n\f\r]/;

function getTokens(less) {
  const tokenizer = tokenize({ css: less }, { ignoreErrors: true });
  const tokens = [];

  while (!tokenizer.endOfFile()) {
    tokens.push(tokenizer.nextToken());
  }

  return tokens;
}

function isComment(token) {
  return token[0] === 'comment';
}

function isInlineComment(token) {
  return isComment(token) && token[4] === 'inline';
}

function getBlockComment(inlineComment) {
  const text = inlineComment[1].slice(2).replace(/(\*\/|\/\*)/g, '*//*');

  return '/*' + text + '*/';
}

function getRaw(tokens) {
  return tokens
    .map((token) =>
      isInlineComment(token) ? getBlockComment(token) : token[1],
    )
    .join('');
}

function isLineEnd(text, index) {
  return lineEndPattern.test(text.slice(index));
}

function restoreInlineComments(text, inlineComments) {
  const commentStarts = getTokens(text)
    .filter(isComment)
    .map((comment) => comment[2]);
  let restored = '';
  let index = 0;

  for (const inlineComment of inlineComments) {
    const blockComment = getBlockComment(inlineComment);
    const starts = commentStarts.filter(
      (commentStart) =>
        commentStart >= index && text.startsWith(blockComment, commentStart),
    );

    const start =
      starts.find((commentStart) =>
        isLineEnd(text, commentStart + blockComment.length),
      ) ?? starts[0];

    if (start === undefined) {
      continue;
    }

    restored += text.slice(index, start) + inlineComment[1];
    index = start + blockComment.length;

    if (!isLineEnd(text, index)) {
      restored += '\n';
    }
  }

  return restored + text.slice(index);
}

class LessStringifier extends Stringifier {
  atrule(node, semicolon) {
    if (!node.mixin && !node.variable && !node.function) {
      super.atrule(node, semicolon);
      return;
    }

    const identifier = node.function ? '' : node.raws.identifier || '@';
    let name = `${identifier}${node.name}`;
    const important = node.raws.important || '';
    let params = '';

    if (node.variable) {
      params = node.value;
    } else if (node.params) {
      params = this.rawValue(node, 'params');
    }

    if (typeof node.raws.afterName !== 'undefined') {
      name += node.raws.afterName;
    } else if (params) {
      name += ' ';
    }

    if (node.nodes) {
      super.block(node, name + params + important);
    } else {
      const end =
        (node.raws.between || '') + important + (semicolon ? ';' : '');
      this.builder(name + params + end, node);
    }
  }

  rawValue(node, prop) {
    const text = super.rawValue(node, prop);
    const less = node.raws[prop]?.less;

    if (less === undefined) {
      return text;
    }

    const tokens = getTokens(less);

    if (text === getRaw(tokens)) {
      return less;
    }

    return restoreInlineComments(text, tokens.filter(isInlineComment));
  }

  comment(node) {
    if (node.inline) {
      const left = super.raw(node, 'left', 'commentLeft');
      const right = super.raw(node, 'right', 'commentRight');
      this.builder(`//${left}${node.text}${right}`, node);
    } else {
      super.comment(node);
    }
  }
}

export default LessStringifier;
