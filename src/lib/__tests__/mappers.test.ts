import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProjectDocument_Serialize, SchemaV1 } from '../../ipc/bindings';
import { parseIngestInput, projectToOrderJson } from '../../utils/time';
import {
  mapCoverConfigToCropRect,
  mapCropRectToCoverConfig,
  mapProjectDocumentToUi,
  mapUiProjectToDraft,
} from '../mappers';

describe('mappers & schema alignment', () => {
  it('round-trips hermes-schema-raw-v1.json between ProjectDocument, UI ProjectData and ProjectDraft', () => {
    const rawFixturePath = path.resolve(
      __dirname,
      '../../../docs/contracts/examples/hermes-schema-raw-v1.json',
    );
    const rawSchema = JSON.parse(fs.readFileSync(rawFixturePath, 'utf-8')) as SchemaV1;

    const doc: ProjectDocument_Serialize = {
      project_id: 'yt_8kiCDZc3rRQ',
      schema: rawSchema,
      skip_enabled: { skip_01: true, skip_02: true },
      media_cached: true,
      raw_audio_rel_path: 'raw_media.webm',
      raw_thumbnail_rel_path: 'raw_media.webp',
      processed_cover_rel_path: 'cover.jpg',
      cover_crop: { x: 0.2, y: 0.0, size: 0.8 },
      updated_at_iso: '2026-12-15T12:00:00Z',
      validation_issues: [],
    };

    const uiProject = mapProjectDocumentToUi(doc, 'C:\\Audiolibros');
    expect(uiProject.chapters).toHaveLength(7);
    expect(uiProject.skipSegments).toHaveLength(2);
    expect(uiProject.skipSegments[1].action).toBe('END_PLAYBACK');

    const draft = mapUiProjectToDraft(uiProject);
    expect(draft.chapters).toEqual(rawSchema.chapters);
    expect(draft.skip_segments).toEqual(rawSchema.skip_segments);

    const exportedOrderJson = JSON.parse(projectToOrderJson(uiProject));
    expect(exportedOrderJson.order_version).toBe('1.0');
    expect(exportedOrderJson.media.title).toBe(rawSchema.media.title);
    expect(exportedOrderJson.skip_segments[1].default_action).toBe('END_PLAYBACK');
  });

  it('parses official order_version 1.0 JSON inside markdown fences', () => {
    const orderFixturePath = path.resolve(
      __dirname,
      '../../../docs/contracts/examples/hermes-order-v1.json',
    );
    const rawOrder = fs.readFileSync(orderFixturePath, 'utf-8');
    const wrapped = `Aquí tienes la orden:\n\`\`\`json\n${rawOrder}\n\`\`\``;
    const parsed = parseIngestInput(wrapped);

    expect(parsed.kind).toBe('order');
    if (parsed.kind === 'order') {
      expect(parsed.payload.media?.author).toBe('Laura Egiptología');
      expect(parsed.payload.skip_segments[1].default_action).toBe('END_PLAYBACK');
    }
  });

  it('keeps normalized CropRect inside [0, 1] bounds', () => {
    const crop = mapCoverConfigToCropRect({
      sourceType: 'youtube_preset',
      zoom: 1.5,
      offsetX: -45,
      offsetY: 45,
    });
    expect(crop.size).toBeGreaterThan(0);
    expect(crop.size).toBeLessThanOrEqual(1);
    expect((crop.x ?? 0) + (crop.size ?? 0)).toBeLessThanOrEqual(1.0001);
    expect((crop.y ?? 0) + (crop.size ?? 0)).toBeLessThanOrEqual(1.0001);

    const round = mapCropRectToCoverConfig(crop);
    expect(round.zoom).toBeCloseTo(1.5, 1);
  });
});
