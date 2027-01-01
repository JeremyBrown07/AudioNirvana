from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from audionirvana.dependencies.file_picker import select_directory, select_files
from audionirvana.dependencies.path_input import normalize_path_input
from audionirvana import settings_ui


class PathInputTests(unittest.TestCase):
    def test_normalization_preserves_path_contents(self):
        path = r"C:\Users\Public\Music\Audio Extract\01 I Would Die 4 U.m4a"
        for raw in (path, f'"{path}"', f'  "{path}"  ', f'  {path}  '):
            with self.subTest(raw=raw):
                self.assertEqual(normalize_path_input(raw), path)
        for value in ("Don't Stop.m4a", '"unfinished', 'unfinished"'):
            self.assertEqual(normalize_path_input(value), value)
        self.assertEqual(normalize_path_input('" spaced name.m4a "'), ' spaced name.m4a ')
        self.assertEqual(normalize_path_input('  ""  '), '')

    def test_file_and_folder_pickers(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / 'Audio Extract'
            folder.mkdir()
            song = folder / "01 Don't Stop.m4a"
            song.touch()
            for quoted in (False, True):
                def wrap(value):
                    return f'  "{value}"  ' if quoted else str(value)

                with self.subTest(quoted=quoted), redirect_stdout(StringIO()):
                    with patch('builtins.input', return_value=wrap(song)):
                        self.assertEqual(select_files(['.m4a']), [song.resolve()])
                    with patch('builtins.input', return_value=wrap(song.name)):
                        self.assertEqual(select_files(['.m4a'], folder), [song.resolve()])
                    with patch('builtins.input', return_value=wrap(folder)):
                        self.assertEqual(select_directory(), folder.resolve())
                    with patch('builtins.input', side_effect=[wrap(folder), '1']):
                        self.assertEqual(select_files(['.m4a']), [song.resolve()])

    def test_custom_output_is_normalized_before_saving(self):
        settings = {}
        with patch('builtins.input', side_effect=['3', '""', '  "C:\\New Output"  ']), redirect_stdout(StringIO()):
            settings_ui._ask_output_location(settings)
        self.assertEqual(settings['output_path'], r'C:\New Output')

    def test_per_run_output_is_normalized(self):
        settings = {'output_mode': '4'}
        with patch.object(settings_ui.cfg, 'get_presets', return_value={}), \
             patch.object(settings_ui, 'run_full_settings', return_value=settings), \
             patch.object(settings_ui, '_offer_save'), \
             patch('builtins.input', side_effect=['""', '"C:\\Run Output"']), \
             redirect_stdout(StringIO()):
            result = settings_ui.get_or_create_settings('source', directory_mode=False)
        self.assertEqual(result['output_path'], r'C:\Run Output')

    def test_saved_quoted_output_path_resolves(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'New Output'
            for mode in ('3', '4'):
                with self.subTest(mode=mode):
                    result = settings_ui.resolve_output(
                        {'output_mode': mode, 'output_path': f'  "{target}"  '}, Path(tmp)
                    )
                    self.assertEqual(result, target.resolve())


if __name__ == '__main__':
    unittest.main()
