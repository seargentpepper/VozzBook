import { describe, expect, it } from 'vitest';
import { AVAILABLE_LOCALES, normalizeLocale, translate } from '../../locales';
import { buildGeminiPrompt } from '../geminiTemplate';

describe('community i18n dictionaries', () => {
  it('ensures 100% key parity across every registered locale', () => {
    const baseKeys = Object.keys(AVAILABLE_LOCALES[0].messages).sort();
    for (const loc of AVAILABLE_LOCALES) {
      const keys = Object.keys(loc.messages).sort();
      expect(keys, `Locale "${loc.code}" keys mismatch base locale`).toEqual(baseKeys);
      for (const k of keys) {
        const value = loc.messages[k as keyof typeof loc.messages];
        expect(value.trim().length, `Empty value for ${loc.code}.${k}`).toBeGreaterThan(0);
      }
    }
  });

  it('interpolates placeholders and normalizes BCP-47 tags cleanly', () => {
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('es-MX')).toBe('es');
    expect(normalizeLocale('fr-FR')).toBe('es');

    expect(translate('es', 'topbar.recents', { count: 4 })).toBe('Recientes (4)');
    expect(translate('en', 'topbar.recents', { count: 4 })).toBe('Recents (4)');
  });

  it('supports bilingual Gemini prompt generation', () => {
    const enPrompt = buildGeminiPrompt('https://youtu.be/8kiCDZc3rRQ', 'en');
    expect(enPrompt).toContain('STRICT RULES:');
    expect(enPrompt).toContain('"source_url": "https://youtu.be/8kiCDZc3rRQ"');

    const esPrompt = buildGeminiPrompt(null, 'es');
    expect(esPrompt).toContain('REGLAS ESTRICTAS:');
  });
});
