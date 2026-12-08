import { describe, expect, it } from 'vitest';
import { APP_FONT, appFontForWeight, mapStyleSheetFonts, withAppFont } from './typography';

describe('appFontForWeight', () => {
  it('maps numeric and named weights', () => {
    expect(appFontForWeight(400)).toBe(APP_FONT.regular);
    expect(appFontForWeight('500')).toBe(APP_FONT.medium);
    expect(appFontForWeight('600')).toBe(APP_FONT.semibold);
    expect(appFontForWeight('bold')).toBe(APP_FONT.bold);
    expect(appFontForWeight(800)).toBe(APP_FONT.extrabold);
  });
});

describe('withAppFont', () => {
  it('maps text styles onto Inter and drops fontWeight', () => {
    expect(withAppFont({ fontSize: 14, fontWeight: '700', color: '#fff' })).toEqual({
      fontSize: 14,
      color: '#fff',
      fontFamily: APP_FONT.bold,
    });
  });

  it('preserves monospace faces', () => {
    expect(withAppFont({ fontFamily: 'Menlo', fontSize: 12 })).toEqual({
      fontFamily: 'Menlo',
      fontSize: 12,
    });
  });

  it('leaves plain view styles alone', () => {
    expect(withAppFont({ flex: 1, backgroundColor: '#000' })).toEqual({
      flex: 1,
      backgroundColor: '#000',
    });
  });
});

describe('mapStyleSheetFonts', () => {
  it('maps only text entries in a sheet', () => {
    const mapped = mapStyleSheetFonts({
      row: { flexDirection: 'row' },
      title: { fontSize: 16, fontWeight: '600' },
    });
    expect(mapped.row).toEqual({ flexDirection: 'row' });
    expect(mapped.title).toEqual({ fontSize: 16, fontFamily: APP_FONT.semibold });
  });
});
