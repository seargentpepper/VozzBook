import type { EngineInfo, ProjectData } from '../types/vozzbook';

export const DEFAULT_ENGINES: EngineInfo[] = [
  {
    name: 'yt-dlp',
    available: true,
    version: 'v2026.03.17',
    origin: 'engines_dir',
    pathLabel: 'carpeta engines/',
  },
  {
    name: 'ffmpeg',
    available: true,
    version: 'v7.1.1',
    origin: 'engines_dir',
    pathLabel: 'carpeta engines/',
  },
  {
    name: 'ffprobe',
    available: true,
    version: 'v7.1.1',
    origin: 'engines_dir',
    pathLabel: 'carpeta engines/',
  },
];

export const SAMPLE_ORDER_JSON_TEXT = `{
  "order_version": "1.0",
  "source_url": "https://www.youtube.com/watch?v=h3rm3sTr1sm",
  "metadata": {
    "title": "¿Evidencias Arqueológicas? — Hermes Trismegisto",
    "author": "Laura Egiptología",
    "language": "es"
  },
  "chapters": [
    {
      "id": "ch-01",
      "start": "00:00:00",
      "title": "Introducción: ¿Quién fue Hermes Trismegisto?"
    },
    {
      "id": "ch-02",
      "start": "00:00:34",
      "title": "El mito esotérico y su supuesto origen egipcio",
      "subchapters": [
        { "id": "sub-02-1", "start": "00:00:34", "title": "La leyenda del 3000 a.C. y el Corpus Hermeticum" },
        { "id": "sub-02-2", "start": "00:01:26", "title": "Manuscritos de Nag Hammadi" }
      ]
    },
    {
      "id": "ch-03",
      "start": "00:01:51",
      "title": "Sincretismo greco-egipcio en Alejandría",
      "subchapters": [
        { "id": "sub-03-1", "start": "00:01:51", "title": "La dinastía ptolemaica y el culto a Thot" },
        { "id": "sub-03-2", "start": "00:03:22", "title": "La Interpretatio Graeca en papiros tardíos" }
      ]
    },
    {
      "id": "ch-04",
      "start": "00:08:40",
      "title": "Evidencia epigráfica en templos y estelas"
    },
    {
      "id": "ch-05",
      "start": "00:13:25",
      "title": "Conclusiones históricas y lectura crítica"
    }
  ],
  "skip_segments": [
    {
      "id": "sk-01",
      "enabled": true,
      "start": "00:13:14",
      "end": "00:13:25",
      "category": "self_promo",
      "action": "SKIP",
      "reason": "Autopromoción breve sobre curso de gnosticismo"
    },
    {
      "id": "sk-02",
      "enabled": true,
      "start": "00:17:31",
      "end": "00:19:04",
      "category": "outro",
      "action": "END_PLAYBACK",
      "reason": "Cierre consolidado CTA + Academia"
    }
  ]
}`;

export const INITIAL_PROJECTS: ProjectData[] = [
  {
    id: 'proj-hermes',
    orderVersion: '1.0',
    sourceUrl: 'https://www.youtube.com/watch?v=h3rm3sTr1sm',
    title: '¿Evidencias Arqueológicas? — Hermes Trismegisto',
    author: 'Laura Egiptología',
    language: 'es',
    durationMs: (19 * 60 + 4) * 1000, // 00:19:04
    cachedRaw: true,
    cacheSizeMb: 18.4,
    updatedAt: 'Hoy, 10:14',
    outputPath: 'C:\\Audiolibros\\hermes-trismegisto.mka',
    cover: {
      sourceType: 'youtube_preset',
      presetId: 'hermes',
      zoom: 1.15,
      offsetX: 0,
      offsetY: 0,
    },
    chapters: [
      {
        id: 'ch-01',
        startTime: '00:00:00',
        title: 'Introducción: ¿Quién fue Hermes Trismegisto?',
        subchapters: [],
      },
      {
        id: 'ch-02',
        startTime: '00:00:34',
        title: 'El mito esotérico y su origen egipcio',
        subchapters: [
          {
            id: 'sub-02-1',
            startTime: '00:00:34',
            title: 'La leyenda del 3000 a.C. y el Corpus Hermeticum',
          },
          {
            id: 'sub-02-2',
            startTime: '00:01:26',
            title: 'Manuscritos de Nag Hammadi',
          },
        ],
      },
      {
        id: 'ch-03',
        startTime: '00:01:51',
        title: 'Sincretismo greco-egipcio',
        subchapters: [
          {
            id: 'sub-03-1',
            startTime: '00:01:51',
            title: 'La dinastía ptolemaica y el culto a Thot',
          },
          {
            id: 'sub-03-2',
            startTime: '00:03:22',
            title: 'La Interpretatio Graeca en los papiros',
          },
        ],
      },
      {
        id: 'ch-04',
        startTime: '00:09:12',
        title: 'Evidencia epigráfica y templos ptolemaicos',
        subchapters: [],
      },
      {
        id: 'ch-05',
        startTime: '00:13:25',
        title: 'Conclusiones: mito literario frente a arqueología',
        subchapters: [],
      },
      {
        id: 'ch-06',
        startTime: '00:25:00',
        title: 'Epílogo: recepción renacentista de Ficino',
        subchapters: [],
      },
    ],
    skipSegments: [
      {
        id: 'sk-01',
        enabled: true,
        startTime: '00:13:14',
        endTime: '00:13:25',
        category: 'self_promo',
        action: 'SKIP',
        reason: 'Autopromoción breve sobre gnosticismo',
      },
      {
        id: 'sk-02',
        enabled: true,
        startTime: '00:17:31',
        endTime: '00:19:04',
        category: 'outro',
        action: 'END_PLAYBACK',
        reason: 'Cierre consolidado CTA + Academia',
      },
    ],
  },
  {
    id: 'proj-stoicism',
    orderVersion: '1.0',
    sourceUrl: 'https://www.youtube.com/watch?v=st01cPr4ct1c',
    title: 'Conferencia: Estoicismo Práctico en la Vida Cotidiana',
    author: 'Cátedra de Filosofía Clásica',
    language: 'es',
    durationMs: (1 * 3600 + 42 * 60 + 18) * 1000, // 01:42:18
    cachedRaw: true,
    cacheSizeMb: 94.6,
    updatedAt: 'Ayer, 21:40',
    outputPath: 'C:\\Audiolibros\\conferencia-estoicismo-practico.mka',
    cover: {
      sourceType: 'youtube_preset',
      presetId: 'stoicism',
      zoom: 1.0,
      offsetX: 0,
      offsetY: 0,
    },
    chapters: [
      {
        id: 'st-01',
        startTime: '00:00:00',
        title: 'Apertura: qué es y qué no es el estoicismo',
        subchapters: [],
      },
      {
        id: 'st-02',
        startTime: '00:14:20',
        title: 'La dicotomía del control según Epicteto',
        subchapters: [
          {
            id: 'st-02-1',
            startTime: '00:14:20',
            title: 'Juicios internos frente a sucesos externos',
          },
          {
            id: 'st-02-2',
            startTime: '00:29:05',
            title: 'El ejercicio de la premeditatio malorum',
          },
        ],
      },
      {
        id: 'st-03',
        startTime: '00:48:10',
        title: 'Marco Aurelio y la escritura como disciplina',
        subchapters: [],
      },
      {
        id: 'st-04',
        startTime: '01:15:30',
        title: 'Preguntas del público y cierre',
        subchapters: [],
      },
    ],
    skipSegments: [
      {
        id: 'st-sk-01',
        enabled: true,
        startTime: '00:00:00',
        endTime: '00:01:12',
        category: 'intro',
        action: 'SKIP',
        reason: 'Cortinilla institucional y presentación del auditorio',
      },
      {
        id: 'st-sk-02',
        enabled: true,
        startTime: '00:46:40',
        endTime: '00:48:05',
        category: 'sponsor',
        action: 'SKIP',
        reason: 'Mención patrocinada de librería editorial',
      },
      {
        id: 'st-sk-03',
        enabled: true,
        startTime: '01:40:15',
        endTime: '01:42:18',
        category: 'outro',
        action: 'END_PLAYBACK',
        reason: 'Aplausos finales y créditos del canal',
      },
    ],
  },
];

export const OPUS_PRESETS = [
  {
    value: '64k_mono' as const,
    label: '64 kbps mono — Enriquecido (defecto)',
    detail: 'Opus VBR · 48 kHz · Óptimo para voz narrativa',
  },
  {
    value: '48k_mono' as const,
    label: '48 kbps mono — Ligero (voz)',
    detail: 'Opus VBR · Tamaño mínimo para sesiones largas',
  },
  {
    value: '96k_stereo' as const,
    label: '96 kbps estéreo — Alta fidelidad',
    detail: 'Opus VBR · Conserva espacialidad y música de fondo',
  },
];

export const SKIP_CATEGORIES = [
  { value: 'intro' as const, label: 'intro' },
  { value: 'sponsor' as const, label: 'sponsor' },
  { value: 'self_promo' as const, label: 'self_promo' },
  { value: 'outro' as const, label: 'outro' },
];

export const SKIP_ACTIONS = [
  { value: 'SKIP' as const, label: 'SKIP' },
  { value: 'END_PLAYBACK' as const, label: 'END_PLAYBACK' },
];
