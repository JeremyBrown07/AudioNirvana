from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from audionirvana import metadata, pipeline, rules


class RulesParsingTests(unittest.TestCase):
    def _parse(self, text: str) -> dict:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "TagRules.txt"
            path.write_text(text, encoding="utf-8")
            with patch.object(rules, "TAG_RULES_PATH", path):
                return rules._parse_rules()

    def test_empty_list_drops_field(self):
        parsed = self._parse('Comment: []\n')
        self.assertEqual(parsed, {"comment": [None]})
        self.assertTrue(rules.is_removed("comment", parsed))
        self.assertTrue(rules.is_removed("COMMENT", parsed))
        self.assertFalse(rules.is_removed("title", parsed))

    def test_substring_and_replace_still_work(self):
        parsed = self._parse(
            'Album: ["(OST)"]\n'
            'Artist: ["feat.", "ft."]\n'
            'Title: ["(Remastered)"]\n'
            'Comment: []\n'
        )
        self.assertEqual(rules.apply("album", "X (OST)", parsed), "X ")
        self.assertEqual(rules.apply("artist", "A feat. B", parsed), "A ft. B")
        self.assertEqual(rules.apply("title", "Song (Remastered)", parsed), "Song ")
        self.assertEqual(rules.apply("comment", "keep me", parsed), "keep me")
        self.assertFalse(rules.is_removed("album", parsed))

    def test_invalid_lines_skipped(self):
        parsed = self._parse(
            'Comment:\n'
            'Comment: "not a list"\n'
            'Comment: [1, 2, 3]\n'
            'Comment: []\n'
        )
        self.assertEqual(parsed, {"comment": [None]})


class MetadataDropTests(unittest.TestCase):
    def test_removed_field_is_not_written(self):
        m4a = {}
        tag_rules = {"comment": [None]}
        metadata._write_tag(m4a, "comment", ["hello"], tag_rules)
        self.assertNotIn("\xa9cmt", m4a)
        metadata._write_tag(m4a, "COMMENT", ["hello"], tag_rules)
        self.assertNotIn("\xa9cmt", m4a)
        metadata._write_tag(m4a, "title", ["Song"], tag_rules)
        self.assertEqual(m4a["\xa9nam"], ["Song"])

    def test_no_rule_keeps_comment(self):
        m4a = {}
        metadata._write_tag(m4a, "comment", ["hello"], {})
        self.assertEqual(m4a["\xa9cmt"], ["hello"])

    def test_album_removal_falls_back_to_unknown_album(self):
        src = Path("C:/Music/song.flac")
        cache = {src: ("Some Album", "1973")}
        out = pipeline._album_output_path(
            src, Path("C:/Out"), {"album": [None]}, cache,
        )
        self.assertEqual(out, Path("C:/Out") / "Unknown Album (1973)" / "song.m4a")


if __name__ == "__main__":
    unittest.main()
