import { describe, expect, it } from 'vitest';
import {
  computeTimeBalance,
  joinOutputPath,
  parseIngestInput,
  projectToOrderJson,
  splitOutputPath,
} from '../../utils/time';
import type { ProjectData } from '../../types/vozzbook';

describe('time & path helpers', () => {
  it('splits and joins Windows and POSIX paths cleanly', () => {
    expect(splitOutputPath('C:\\Users\\Admin\\Audiolibros\\mi-libro.mka')).toEqual({
      outputDir: 'C:\\Users\\Admin\\Audiolibros',
      fileName: 'mi-libro.mka',
    });
    expect(splitOutputPath('/tmp/books/obra.mka')).toEqual({
      outputDir: '/tmp/books',
      fileName: 'obra.mka',
    });
    expect(joinOutputPath('C:\\Users\\Admin\\', 'obra.mka')).toBe(
      'C:\\Users\\Admin\\obra.mka',
    );
  });

  it('parses fenced Gemini Order JSON using canonical media/default_action and legacy fallbacks', () => {
    const fenced = [
      'Aquí tienes la estructura solicitada:',
      '```json',
      JSON.stringify({
        order_version: '1.0',
        source_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        metadata: { title: 'Obra Demo', author: 'Canal', language: 'es' },
        chapters: [{ start: '00:00:00', title: 'Intro' }],
        skip_segments: [
          {
            start: '00:00:00',
            end: '00:00:15',
            category: 'intro',
            action: 'SKIP',
            reason: 'Intro corta',
          },
        ],
      }),
      '```',
    ].join('\n');

    const result = parseIngestInput(fenced);
    expect(result.kind).toBe('order');
    if (result.kind === 'order') {
      expect(result.payload.media?.title).toBe('Obra Demo');
      expect(result.payload.chapters).toHaveLength(1);
      expect(result.payload.skip_segments[0]?.action).toBe('SKIP');
    }
  });

  it('emits canonical order_version 1.0 JSON with media and default_action', () => {
    const project: ProjectData = {
      id: 'p1',
      orderVersion: '1.0',
      sourceUrl: 'https://youtu.be/abc123',
      title: 'Libro',
      author: 'Autor',
      language: 'es',
      durationMs: 600_000,
      cachedRaw: false,
      updatedAt: '2026-01-01T00:00:00Z',
      outputPath: 'C:\\Out\\libro.mka',
      cover: { sourceType: 'youtube_preset', zoom: 1.15, offsetX: 0, offsetY: 0 },
      chapters: [{ id: 'c1', startTime: '00:00:00', title: 'Inicio', subchapters: [] }],
      skipSegments: [
        {
          id: 's1',
          enabled: true,
          startTime: '00:00:00',
          endTime: '00:00:20',
          category: 'intro',
          action: 'SKIP',
          reason: 'Intro',
        },
      ],
    };

    const parsed = JSON.parse(projectToOrderJson(project));
    expect(parsed.media).toEqual({ title: 'Libro', author: 'Autor', language: 'es' });
    expect(parsed.metadata).toBeUndefined();
    expect(parsed.skip_segments[0].default_action).toBe('SKIP');
    expect(parsed.skip_segments[0].action).toBeUndefined();
  });

  it('merges overlapping skip segments when calculating baked duration', () => {
    const balance = computeTimeBalance(120_000, [
      {
        id: '1',
        enabled: true,
        startTime: '00:00:10',
        endTime: '00:00:30',
        category: 'sponsor',
        action: 'SKIP',
        reason: 'A',
      },
      {
        id: '2',
        enabled: true,
        startTime: '00:00:20',
        endTime: '00:00:40',
        category: 'self_promo',
        action: 'SKIP',
        reason: 'B',
      },
      {
        id: '3',
        enabled: false,
        startTime: '00:01:00',
        endTime: '00:01:20',
        category: 'outro',
        action: 'END_PLAYBACK',
        reason: 'Disabled',
      },
    ]);

    expect(balance.activeCount).toBe(2);
    expect(balance.totalCutMs).toBe(30_000);
    expect(balance.finalBakedMs).toBe(90_000);
  });
});
