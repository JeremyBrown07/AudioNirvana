/* AudioNirvana UI prototype — mock data (mirrors the shape of audionirvana/config.json + folders) */

const BASE_SETTINGS = {
  output_mode: '2',
  output_path: '',
  copy_meta: true,
  artwork_max_dimension: 1200,
  copy_lyrics: true,
  hierarchy_mode: '2',
  encoder: '1',
  bitrate: '576k',
  vbr_mode: '5',
  show_window: false,
  max_workers: 8,
};

const ENCODERS = {
  '1': { name: 'System FFmpeg-AAC', short: 'FFmpeg-AAC', desc: "Uses 'ffmpeg' from PATH" },
  '2': { name: 'Bundled FFmpeg-AAC', short: 'FFmpeg-AAC (bundled)', desc: 'Standalone FFmpeg in audionirvana\\fdk-aac' },
  '3': { name: 'FDK-AAC', short: 'FDK-AAC', desc: 'Bundled; best quality at lower sizes' },
};

const VBR_RANGES = {
  '1': { rng: '~24–40 kbps', note: 'smallest files' },
  '2': { rng: '~56–80 kbps', note: '' },
  '3': { rng: '~88–120 kbps', note: '' },
  '4': { rng: '~120–160 kbps', note: '' },
  '5': { rng: '~190–260 kbps', note: 'highest quality' },
};

const OUTPUT_LABELS = { '1': 'Music folder', '2': 'Next to source', '3': 'Custom folder', '4': 'Ask each run' };
const STD_BITRATES = ['256k', '340k', '576k'];

const ACCENTS = {
  green: { name: 'Green', c: '#1ed760', soft: 'rgba(30,215,96,.18)', ink: '#04150a' },
  teal: { name: 'Teal', c: '#2dd4bf', soft: 'rgba(45,212,191,.18)', ink: '#03201c' },
  violet: { name: 'Violet', c: '#b18cff', soft: 'rgba(177,140,255,.2)', ink: '#120629' },
  amber: { name: 'Amber', c: '#fbbf24', soft: 'rgba(251,191,36,.16)', ink: '#241603' },
};

const RULE_FIELDS = ['Album', 'Artist', 'Title', 'Album Artist', 'Genre', 'Composer', 'Comment'];

function F(id, name, format, dur, rel, extra) {
  return Object.assign({ id, name, format, dur, rel: rel || '', lrc: false, fail: false, existing: false }, extra || {});
}

const FOLDERS = [
  {
    id: 'f_abhimaan', name: 'Abhimaan', grad: 'g2', kind: 'directory', lastUsedAt: 4,
    path: 'C:\\Users\\Public\\Music\\Telegram Music\\Abhimaan',
    files: [
      F('ab1', '01 Meet Na Mila Re Man Ka.flac', 'FLAC', '4:31', 'Abhimaan', { lrc: true }),
      F('ab2', '02 Teri Bindiya Re.flac', 'FLAC', '4:23', 'Abhimaan', { lrc: true, existing: true }),
      F('ab3', '03 Piya Bina Piya Bina.flac', 'FLAC', '4:12', 'Abhimaan', { lrc: true }),
      F('ab4', '04 Lut Gaye Tere Mohabbat Mein.flac', 'FLAC', '4:05', 'Abhimaan', {}),
      F('ab5', '05 Nadiya Kinare Pe.flac', 'FLAC', '3:58', 'Abhimaan', { lrc: true }),
      F('ab6', '06 Tere Mere Sapne.flac', 'FLAC', '4:18', 'Abhimaan', { existing: true }),
      F('ab7', '07 Teri Bindiya Re (Instrumental).wav', 'WAV', '4:26', 'Abhimaan\\Bonus', {}),
      F('ab8', '08 Meet Na Mila (Reprise).flac', 'FLAC', '3:47', 'Abhimaan\\Bonus', {}),
    ],
  },
  {
    id: 'f_guide', name: 'Guide', grad: 'g1', kind: 'file', lastUsedAt: 5,
    path: 'C:\\Users\\Public\\Music\\Telegram Music\\Guide',
    files: [
      F('gd1', 'TestAudio1.flac', 'FLAC', '3:21', '', {}),
      F('gd2', 'TestAudio1.m4a', 'ALAC', '3:21', '', {}),
      F('gd3', 'Audio.flac', 'FLAC', '2:55', '', { existing: true }),
      F('gd4', 'Audio.wav', 'WAV', '2:55', '', {}),
      F('gd5', 'Morning Raga.flac', 'FLAC', '4:02', '', { lrc: true }),
      F('gd6', 'Night Loop.wav', 'WAV', '1:48', '', {}),
    ],
  },
  {
    id: 'f_test', name: 'Test', grad: 'g4', kind: 'file', lastUsedAt: 2,
    path: 'C:\\Users\\Public\\Downloads\\Telegram\\Amazon 2026-07-26\\Test',
    files: [
      F('ts1', 'Sample A.flac', 'FLAC', '3:05', '', { lrc: true }),
      F('ts2', 'Sample B.wav', 'WAV', '2:14', '', {}),
      F('ts3', 'Sample C.m4a', 'ALAC', '3:33', '', { lrc: true }),
    ],
  },
  {
    id: 'f_testflac', name: 'Test flac', grad: 'g5', kind: 'file', lastUsedAt: 3,
    path: 'C:\\Users\\brownyd\\Documents\\Test flac',
    files: [
      F('tf1', 'TestAudio1.flac', 'FLAC', '3:21', '', {}),
      F('tf2', 'TestAudio2.flac', 'FLAC', '2:47', '', { lrc: true }),
      F('tf3', 'TestAudio3.wav', 'WAV', '1:59', '', {}),
    ],
  },
  {
    id: 'f_telegram', name: 'Telegram', grad: 'g3', kind: 'directory', lastUsedAt: 6,
    path: 'C:\\Users\\Public\\Downloads\\Telegram',
    files: [
      F('tg1', '01 Dil Se Re.flac', 'FLAC', '5:42', 'Dil Se', { lrc: true }),
      F('tg2', '02 Chaiyya Chaiyya.flac', 'FLAC', '6:51', 'Dil Se', { lrc: true }),
      F('tg3', '03 Jiya Jale.flac', 'FLAC', '5:06', 'Dil Se', { lrc: true, existing: true }),
      F('tg4', '04 Ae Ajnabi.flac', 'FLAC', '5:18', 'Dil Se', { lrc: true }),
      F('tg5', '05 Satrangi Re.flac', 'FLAC', '5:33', 'Dil Se', {}),
      F('tg6', '06 Ishq Bina.flac', 'FLAC', '5:38', 'Taal', { lrc: true }),
      F('tg7', '07 Koi Kahe Kehta Rahe.flac', 'FLAC', '5:50', 'Dil Chahta Hai', { lrc: true }),
      F('tg8', '08 Broken File.flac', 'FLAC', '4:10', 'Dil Chahta Hai', { fail: true }),
    ],
  },
];

function P(id, folderId, name, lastUsed, overrides) {
  return { id, folderId, name, lastUsed, settings: Object.assign({}, BASE_SETTINGS, overrides || {}) };
}

const PRESETS = [
  P('p_fdk5', 'f_guide', 'FDK VBR5', true, { output_mode: '2', encoder: '3', vbr_mode: '5', copy_lyrics: true }),
  P('p_aac_abh', 'f_abhimaan', 'AAC 576k', true, { output_mode: '1', encoder: '1', bitrate: '576k', hierarchy_mode: '2' }),
  P('p_mirror_test', 'f_test', 'Mirror AAC 340k', true, { output_mode: '2', encoder: '1', bitrate: '340k', hierarchy_mode: '1', copy_lyrics: false }),
  P('p_default_tf', 'f_testflac', 'Default', true, { output_mode: '4', encoder: '1', bitrate: '576k', max_workers: 4 }),
  P('p_aac_tg', 'f_telegram', 'AAC 576k', true, { output_mode: '2', encoder: '1', bitrate: '576k', artwork_max_dimension: 1200 }),
  P('p_fdk3_tg', 'f_telegram', 'FDK VBR3 Compact', false, { output_mode: '1', encoder: '3', vbr_mode: '3', artwork_max_dimension: 800, max_workers: 6, copy_lyrics: false }),
];

const RUNS = [
  { id: 'r1', whenLabel: 'Today 14:32', mode: 'directory', folderId: 'f_abhimaan', folderName: 'Abhimaan', skipped: 2, total: 8, converted: 6, meta: 6, lyrics: 3, failed: 0, cancelled: false, failedNames: [] },
  { id: 'r2', whenLabel: 'Today 11:05', mode: 'file', folderId: 'f_guide', folderName: 'Guide', skipped: 0, total: 4, converted: 4, meta: 4, lyrics: 1, failed: 0, cancelled: false, failedNames: [] },
  { id: 'r3', whenLabel: 'Yesterday 21:18', mode: 'directory', folderId: 'f_telegram', folderName: 'Telegram', skipped: 3, total: 9, converted: 5, meta: 5, lyrics: 3, failed: 1, cancelled: false, failedNames: ['08 Broken File.flac'] },
  { id: 'r4', whenLabel: 'Nov 28, 19:02', mode: 'file', folderId: 'f_testflac', folderName: 'Test flac', skipped: 0, total: 3, converted: 1, meta: 1, lyrics: 0, failed: 0, cancelled: true, failedNames: [] },
];

const BACKUPS = [
  { id: 'b1', name: 'config-20261219-143200.json', when: 'Today 14:32', size: '4.1 KB' },
  { id: 'b2', name: 'config-20261218-210455.json', when: 'Yesterday 21:04', size: '3.8 KB' },
  { id: 'b3', name: 'config-20261214-090112.json', when: 'Dec 14, 09:01', size: '3.2 KB' },
  { id: 'b4', name: 'config-20261201-175530.json', when: 'Dec 1, 17:55', size: '2.9 KB' },
];

const SAVED_RULES = [
  { field: 'Album', search: ' (Original Motion Picture Soundtrack)', replace: '' },
  { field: 'Artist', search: 'feat.', replace: '' },
  { field: 'Artist', search: 'ft.', replace: '' },
  { field: 'Title', search: ' [Remastered]', replace: '' },
  { field: 'Album', search: 'OST', replace: 'Soundtrack' },
];
