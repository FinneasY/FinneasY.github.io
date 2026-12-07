"""Regression checks for incremental translation and protected editorial revisions."""
import contextlib
import copy
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location('article_translations',Path(__file__).with_name('translate_site.py'))
tr = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(tr)

class TranslationWorkflow(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.original = (tr.ROOT,tr.CACHE,tr.GLOSSARY)
        tr.ROOT = self.root
        tr.CACHE = self.root/'source/_data/translations-en.json'
        tr.GLOSSARY = self.root/'source/_data/economics-glossary.json'
        tr.CACHE.parent.mkdir(parents=True)
        tr.GLOSSARY.write_text('{"聚类": "clustering"}')
        self.source = self.root/'source/_posts/note.md'
        self.source.parent.mkdir()
        self.source.write_text('---\ntitle: 测试\nurlname: note\n---\n# 标题\n\n**解释** $x+y$\n\n$$\na=b\n$$\n\n```stata\nreg y x\n```\n\n- [链接](https://example.com)\n')
        self.response = self.root/'response.json'
        self.make_response('Explanation')

    def tearDown(self):
        tr.ROOT,tr.CACHE,tr.GLOSSARY = self.original
        self.temp.cleanup()

    def run_command(self,*arguments):
        previous = sys.argv
        sys.argv = ['translate_site.py',*map(str,arguments)]
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                tr.main()
        finally:
            sys.argv = previous

    def make_response(self,word):
        article = tr.articles()['note']
        masked,_ = tr.protect(article['content'])
        self.response.write_text(json.dumps({'source_hash':article['source_hash'],'title_en':'Test','content_masked':masked.replace('标题','Heading').replace('解释',word).replace('链接','Link')}))

    def cache(self):
        return json.loads(tr.CACHE.read_text())

    def test_unchanged_source_reuses_cache_without_writes(self):
        self.run_command('import','note',self.response)
        before = tr.CACHE.read_bytes()
        self.run_command('status')
        self.run_command('check')
        self.assertEqual(tr.CACHE.read_bytes(),before)

    def test_reviewed_version_survives_source_change_and_new_candidate(self):
        self.run_command('import','note',self.response)
        self.run_command('review','note')
        old = copy.deepcopy(self.cache()['articles']['note'])
        self.source.write_text(self.source.read_text().replace('解释','新的解释'))
        self.make_response('New explanation')
        self.run_command('import','note',self.response)
        entry = self.cache()['articles']['note']
        self.assertEqual(entry['content_en'],old['content_en'])
        self.assertEqual(entry['source_hash'],old['source_hash'])
        self.assertTrue(entry['reviewed'])
        self.assertEqual(entry['status'],'needs_update')
        self.assertIn('candidate',entry)
        self.run_command('accept-candidate','note')
        self.assertEqual(self.cache()['articles']['note']['previous_reviewed']['content_en'],old['content_en'])
        self.run_command('check')

    def test_changed_glossary_and_prompt_revision_invalidate_cache(self):
        self.run_command('import','note',self.response)
        self.run_command('review','note')
        tr.GLOSSARY.write_text('{"聚类": "cluster"}')
        self.run_command('reconcile')
        self.assertEqual(self.cache()['articles']['note']['status'],'needs_update')
        article = tr.articles()['note']
        entry = self.cache()['articles']['note']
        entry['glossary_hash'] = tr.digest(tr.GLOSSARY.read_text())
        entry['translation_revision'] = 'old-model'
        self.assertEqual(tr.status(entry,article,entry['glossary_hash']),'needs_update')

    def test_math_code_links_and_structure_cannot_be_changed(self):
        self.run_command('import','note',self.response)
        entry = self.cache()['articles']['note']
        for old,new in [('$x+y$','$x-y$'),('reg y x','reg x y'),('example.com','example.org'),('# Heading','## Heading')]:
            response = {'source_hash':entry['source_hash'],'title_en':'Test','content_en':entry['content_en'].replace(old,new)}
            self.response.write_text(json.dumps(response))
            with self.assertRaises(ValueError):
                self.run_command('import','note',self.response)
        self.run_command('check')

    def test_proofreading_is_explicit_and_source_hash_is_required(self):
        self.run_command('import','note',self.response)
        edited = self.root/'proofread.md'
        self.run_command('export-english','note','--output',edited)
        edited.write_text(edited.read_text().replace('Explanation','A clearer explanation'))
        self.run_command('proofread','note',edited)
        self.assertTrue(self.cache()['articles']['note']['reviewed'])
        self.source.write_text(self.source.read_text()+'\nAnother paragraph.\n')
        with self.assertRaises(ValueError):
            self.run_command('import','note',self.response)

    def test_math_labels_translate_without_allowing_equation_changes(self):
        self.source.write_text(self.source.read_text()+r'$$y=x+\underbrace{a}_{\text{选择偏差}}$$'+'\n')
        article = tr.articles()['note']
        labels = {'选择偏差':'Selection bias'}
        english = tr.localize_math_text(article['content'],labels)
        response = {'source_hash':article['source_hash'],'title_en':'Test','content_en':english,'math_text_en':labels}
        self.response.write_text(json.dumps(response))
        self.run_command('import','note',self.response)
        self.run_command('check')
        self.run_command('review','note')
        edited = self.root/'edited.md'
        edited.write_text(english.replace('解释','Explanation'))
        self.run_command('proofread','note',edited)
        self.assertIn(r'\text{Selection bias}',self.cache()['articles']['note']['content_en'])
        response['content_en'] = english.replace('y=x+','y=x-')
        self.response.write_text(json.dumps(response))
        with self.assertRaises(ValueError):
            self.run_command('import','note',self.response)
        with self.assertRaises(ValueError):
            tr.localize_math_text(article['content'],{'选择偏差':r'\frac{a}{b}'})

if __name__ == '__main__':
    unittest.main()
