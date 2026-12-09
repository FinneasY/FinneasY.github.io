'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {parseShuoshuo} = require('./shuoshuo');

test('shortcut paragraphs, Markdown and YAML punctuation survive without losing old entries', () => {
  const source = '- date: 2026 12 08 18:12:29\n  content:  \n    第一段：测试😭\n\n第二段: # 原文\n\n- 第三段列表\n  tags:\n    - 生活\n- date: 2024-12-15 10:55:26\n  content: |\n    旧内容\n  tags: [测试]\n';
  const entries = parseShuoshuo(source);
  assert.equal(entries.length,2);
  assert.equal(entries[0].content,'第一段：测试😭\n\n第二段: # 原文\n\n- 第三段列表\n');
  assert.deepEqual(entries[0].tags,['生活']);
  assert.equal(entries[1].content,'旧内容\n');
});

test('well-formed literal blocks retain code indentation and paragraph breaks', () => {
  const source = '- date: 2026-12-08\n  content: |\n    第一段\n\n        code: value # comment\n    tags: 这是正文\n  tags: []\n';
  assert.equal(parseShuoshuo(source)[0].content,'第一段\n\n    code: value # comment\ntags: 这是正文\n');
});

test('plain shortcut content is text even when it resembles YAML', () => {
  const source = '- date: 2026 12 08 18:12:29\n  content:  \n    名称: 值 # 标签\n  tags: [生活]\n';
  assert.equal(parseShuoshuo(source)[0].content,'名称: 值 # 标签\n');
});

test('invalid metadata fails instead of silently deploying an empty page', () => {
  for (const source of ['content: text\n','- date: test\n  content: text\n  tags: broken\n','- date: test\n  content: null\n','- content: text\n']) {
    assert.throws(()=>parseShuoshuo(source));
  }
});

test('Hexo uses the compatibility reader only for the updates data file', async () => {
  const Hexo = require('hexo');
  const root = path.resolve(__dirname,'..');
  const hexo = new Hexo(root,{silent:true});
  await hexo.init();
  const text = '- date: today\n  content:  \n    第一段\n\n第二段\n  tags: []\n';
  const updates = hexo.render.renderSync({path:path.join(root,'source/_data/shuoshuo.yml'),text});
  assert.equal(updates[0].content,'第一段\n\n第二段\n');
  const other = hexo.render.renderSync({path:path.join(root,'source/_data/other.yml'),text:'name: example\n'});
  assert.deepEqual(other,{name:'example'});
});
