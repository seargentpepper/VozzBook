import { describe, expect, it } from 'vitest';
import { buildGeminiPrompt, extractYoutubeUrlCandidate } from '../geminiTemplate';

describe('geminiTemplate (DEBT-004)', () => {
  it('detects valid YouTube URLs and ignores non-URL text', () => {
    expect(
      extractYoutubeUrlCandidate('https://www.youtube.com/watch?v=8kiCDZc3rRQ&list=PL123'),
    ).toBe('https://www.youtube.com/watch?v=8kiCDZc3rRQ&list=PL123');
    expect(extractYoutubeUrlCandidate('https://youtu.be/8kiCDZc3rRQ')).toBe(
      'https://youtu.be/8kiCDZc3rRQ',
    );
    expect(extractYoutubeUrlCandidate('texto sin enlace')).toBeNull();
  });

  it('pre-fills source_url and FUENTE A PROCESAR when a YouTube URL is provided', () => {
    const url = 'https://www.youtube.com/watch?v=8kiCDZc3rRQ';
    const prompt = buildGeminiPrompt(url);

    expect(prompt).toContain('"order_version": "1.0"');
    expect(prompt).toContain(`"source_url": "${url}"`);
    expect(prompt).toContain(`FUENTE A PROCESAR:\n${url}`);
    expect(prompt).toContain('"media": {');
    expect(prompt).toContain('"default_action": "SKIP"');
    expect(prompt).toContain('Consolidación de cierre');
  });

  it('uses default placeholders when no YouTube URL is available', () => {
    const prompt = buildGeminiPrompt('');
    expect(prompt).toContain('"source_url": "URL_DEL_VIDEO"');
    expect(prompt).toContain('[PEGAR AQUÍ URL, TRANSCRIPCIÓN O NOTAS DEL VIDEO]');
  });
});
