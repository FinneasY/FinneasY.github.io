'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {parseShuoshuo} = require(path.join(hexo.base_dir,'tools/shuoshuo.js'));
const source = path.join(hexo.source_dir,'_data/shuoshuo.yml');

hexo.extend.filter.register('after_init', () => {
  const original = hexo.extend.renderer.get('yml',true);
  hexo.extend.renderer.register('yml',original.output,function(data,options) {
    if (data.path && path.resolve(data.path) === source) return parseShuoshuo(data.text);
    return original.call(this,data,options);
  },true);
});

// Hexo logs data-file errors but can otherwise deploy an empty page. Validate
// explicitly, and refresh this record even when an old database cached bad data.
hexo.extend.filter.register('before_generate', async () => {
  const entries = parseShuoshuo(fs.readFileSync(source,'utf8'));
  await hexo.model('Data').save({_id:'shuoshuo',data:entries});
  hexo.locals.invalidate();
});
