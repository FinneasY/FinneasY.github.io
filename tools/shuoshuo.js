'use strict';

const yaml = require('js-yaml');

// The iOS shortcut prefixes only the first line of its input with four spaces.
// Convert these legacy plain content fields to literal blocks before YAML reads
// them. Metadata and explicit | / > / quoted fields retain normal YAML rules.
function normalizeShortcutContent(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^  content:[ \t]*$/.test(lines[i])) {
      result.push(lines[i]);
      continue;
    }
    let end = i + 1;
    while (end < lines.length && !/^(?:- date:|  (?:date|key|tags):)/.test(lines[end])) end++;
    const body = lines.slice(i + 1, end);
    const first = body.findIndex(line => line.trim());
    if (first < 0 || !body[first].startsWith('    ')) {
      throw new Error('说说 content 后需要正文；请使用 content: | 并缩进正文。');
    }
    const indented = body.every(line => !line.trim() || line.startsWith('    '));
    const text = body.map((line,index) =>
      indented || index === first ? line.replace(/^ {4}/, '') : line);
    result.push('  content: |', ...text.map(line => line ? '    ' + line : ''));
    i = end - 1;
  }
  return result.join('\n');
}

function parseShuoshuo(source) {
  const entries = yaml.load(normalizeShortcutContent(source));
  if (!Array.isArray(entries)) throw new Error('说说数据必须是列表，不能发布空白页面。');
  entries.forEach((item,index) => {
    const validDate = item && ((typeof item.date === 'string' && item.date.trim()) ||
      (item.date instanceof Date && !Number.isNaN(item.date.valueOf())));
    if (!validDate || typeof item.content !== 'string' || !item.content.trim()) {
      throw new Error(`第 ${index + 1} 条说说缺少有效日期或正文。`);
    }
    if (item.tags != null && (!Array.isArray(item.tags) || item.tags.some(tag => typeof tag !== 'string'))) {
      throw new Error(`第 ${index + 1} 条说说的 tags 必须是文字列表。`);
    }
  });
  return entries;
}

module.exports = {normalizeShortcutContent,parseShuoshuo};
