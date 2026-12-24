import { describe, expect, it } from 'vitest';
import {
  absoluteAutomationBotUrl,
  automationBotCallId,
  automationBotHasRecordingActions,
  automationBotOutcomeTone,
  buildOutcomeYesFilterPayload,
  durationPresetParams,
  durationSortParams,
  emptyOutcomeYesFilters,
  filterAutomationBotCallsByLanguage,
  formatAutomationBotCommentedAt,
  formatAutomationBotOutcomeValue,
  formatAutomationBotRowLanguage,
  pickAutomationBotCommentMeta,
  pickAutomationBotOutcome,
  pickAutomationBotOutcomeField,
  pickAutomationBotTranscript,
  pickLinkRequestedWhatsappMeta,
} from './automationBotCalls';

describe('automationBotCallId', () => {
  it('prefers _id', () => {
    expect(automationBotCallId({ _id: 'abc', id: 'x' })).toBe('abc');
  });
});

describe('automationBotHasRecordingActions', () => {
  it('true for completed / duration / recording url', () => {
    expect(automationBotHasRecordingActions({ status: 'completed' })).toBe(true);
    expect(automationBotHasRecordingActions({ call_duration: 12 })).toBe(true);
    expect(automationBotHasRecordingActions({ recording_url: 'https://x/a.mp3' })).toBe(true);
    expect(automationBotHasRecordingActions({ status: 'queued' })).toBe(false);
  });
});

describe('absoluteAutomationBotUrl', () => {
  it('keeps absolute and joins relative', () => {
    expect(absoluteAutomationBotUrl('https://cdn/a.mp3')).toBe('https://cdn/a.mp3');
    expect(absoluteAutomationBotUrl('/rec/a.mp3', 'https://host')).toBe('https://host/rec/a.mp3');
  });
});

describe('pickAutomationBotCommentMeta', () => {
  it('reads string and object comments', () => {
    expect(pickAutomationBotCommentMeta({ comment: 'hi', commented_by: 'A' })).toEqual({
      text: 'hi',
      by: 'A',
      name: 'A',
      at: '',
    });
    expect(
      pickAutomationBotCommentMeta({ comments: { comment: 'ok', commented_by: 'B' } }),
    ).toEqual({ text: 'ok', by: 'B', name: 'B', at: '' });
  });

  it('prefers commented_by_name and commented_at over ids', () => {
    expect(
      pickAutomationBotCommentMeta({
        comment: 'called back',
        commented_by: '665f1c2a9b1e4d0012ab34cd',
        commented_by_id: '665f1c2a9b1e4d0012ab34cd',
        commented_by_name: 'Ravi Kumar',
        commented_at: '2026-12-21T08:20:11.432Z',
      }),
    ).toEqual({
      text: 'called back',
      by: 'Ravi Kumar',
      name: 'Ravi Kumar',
      at: '2026-12-21T08:20:11.432Z',
    });
    expect(formatAutomationBotCommentedAt('2026-12-21T08:20:11.432Z')).toMatch(/2026/);
  });
});

describe('pickAutomationBotTranscript', () => {
  it('reads text and segments', () => {
    expect(pickAutomationBotTranscript({ transcript: 'hello' }).text).toBe('hello');
    expect(
      pickAutomationBotTranscript({
        transcript: { text: 't', segments: [{ speaker: 'bot', text: 'hi' }] },
      }).segments,
    ).toHaveLength(1);
  });
});

describe('duration + outcome filters', () => {
  it('maps duration presets and sort', () => {
    expect(durationPresetParams('gte_1min')).toEqual({ minDurationSec: 60 });
    expect(durationPresetParams('range_1_3min')).toEqual({
      minDurationSec: 60,
      maxDurationSec: 180,
    });
    expect(durationSortParams('duration_desc')).toEqual({
      sortBy: 'call_duration',
      sortOrder: 'desc',
    });
  });

  it('builds outcome yes payload', () => {
    const filters = emptyOutcomeYesFilters();
    filters.interested = 'yes';
    filters.linkRequested = 'yes';
    expect(buildOutcomeYesFilterPayload(filters)).toEqual({
      interested: 'yes',
      linkRequested: 'yes',
    });
    expect(buildOutcomeYesFilterPayload(emptyOutcomeYesFilters())).toBeUndefined();
  });

  it('parses outcome fields and tones', () => {
    const outcome = pickAutomationBotOutcome({
      outcome: { interested: { value: 'Yes', confidence: 0.9, evidence: 'said yes' } },
    });
    const field = pickAutomationBotOutcomeField(outcome, 'interested');
    expect(formatAutomationBotOutcomeValue(field)).toBe('yes');
    expect(automationBotOutcomeTone('yes')).toBe('yes');
    expect(pickLinkRequestedWhatsappMeta({ linkRequestedLeadWhatsappTemplate: 'tpl_a' }).template).toBe(
      'tpl_a',
    );
  });

  it('filters by row language', () => {
    const rows = [{ language: 'hindi' }, { language: 'tamil' }, { language: 'hi' }];
    expect(filterAutomationBotCallsByLanguage(rows, 'hindi')).toHaveLength(2);
    expect(formatAutomationBotRowLanguage({ language: 'en' })).toBe('english');
  });
});
