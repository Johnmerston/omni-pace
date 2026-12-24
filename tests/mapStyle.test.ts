import { describe, expect, it } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import { applyOmniTheme, DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM } from '../src/lib/mapStyle';

interface TestLayer {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
}

function baseStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'dark',
    sources: { openmaptiles: { type: 'vector', url: 'https://example.test/planet' } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': 'rgb(12,12,12)' } },
      { id: 'water', type: 'fill', paint: { 'fill-color': 'rgb(27,27,29)' } },
      {
        id: 'landcover_wood',
        type: 'fill',
        paint: {
          'fill-color': 'rgb(32,32,32)',
          'fill-pattern': 'wood-pattern',
          'fill-opacity': ['interpolate', ['exponential', 0.3], ['zoom'], 8, 0, 10, 0.8, 13, 0.4],
        },
      },
      { id: 'highway_minor', type: 'line', paint: { 'line-color': '#181818' } },
      {
        id: 'highway_major_inner',
        type: 'line',
        paint: { 'line-color': 'hsl(0,0%,7%)', 'line-width': 4 },
      },
      {
        id: 'highway_motorway_inner',
        type: 'line',
        paint: { 'line-color': ['interpolate', ['linear'], ['zoom'], 6, '#000'] },
      },
      {
        id: 'highway_name_other',
        type: 'symbol',
        paint: { 'text-color': 'rgba(80, 78, 78, 1)', 'text-halo-width': 1 },
      },
      { id: 'place_city', type: 'symbol', paint: { 'text-color': 'rgb(101,101,101)' } },
    ],
  } as unknown as StyleSpecification;
}

function layers(style: StyleSpecification): TestLayer[] {
  return (style as unknown as { layers: TestLayer[] }).layers;
}

function paintOf(style: StyleSpecification, id: string): Record<string, unknown> {
  const layer = layers(style).find((candidate) => candidate.id === id);
  if (!layer) throw new Error(`Missing layer ${id}`);
  return layer.paint ?? {};
}

describe('applyOmniTheme', () => {
  it('recolours the OpenFreeMap dark style into Titan Blue by default', () => {
    const styled = applyOmniTheme(baseStyle());
    expect((styled as unknown as { name: string }).name).toBe('Omni Titan Blue');
    expect(paintOf(styled, 'background')['background-color']).toBe('#061127');
    expect(paintOf(styled, 'water')['fill-color']).toBe('#0a2c5e');
    expect(paintOf(styled, 'highway_minor')['line-color']).toBe('#234c7d');
    expect(paintOf(styled, 'highway_major_inner')['line-color']).toBe('#4a75b0');
    expect(paintOf(styled, 'highway_motorway_inner')['line-color']).toBe('#9dc9ff');
    expect(paintOf(styled, 'place_city')['text-color']).toBe('#e1edff');
  });

  it('builds a deep sapphire palette for Crystal Night', () => {
    const styled = applyOmniTheme(baseStyle(), 'crystal');
    expect((styled as unknown as { name: string }).name).toBe('Omni Crystal Night');
    expect(paintOf(styled, 'background')['background-color']).toBe('#040b18');
    expect(paintOf(styled, 'water')['fill-color']).toBe('#082341');
    expect(paintOf(styled, 'highway_minor')['line-color']).toBe('#1c3a5b');
    expect(paintOf(styled, 'highway_major_inner')['line-color']).toBe('#3c6ea3');
    expect(paintOf(styled, 'highway_motorway_inner')['line-color']).toBe('#6fcbff');
    expect(paintOf(styled, 'place_city')['text-color']).toBe('#d6e7fa');
  });

  it('falls back to Titan Blue for an unknown theme name', () => {
    const styled = applyOmniTheme(baseStyle(), 'nope' as never);
    expect((styled as unknown as { name: string }).name).toBe('Omni Titan Blue');
  });

  it('builds a warm dusk palette for Adventure Clay', () => {
    const styled = applyOmniTheme(baseStyle(), 'clay');
    expect((styled as unknown as { name: string }).name).toBe('Omni Adventure Clay');
    expect(paintOf(styled, 'background')['background-color']).toBe('#160d09');
    expect(paintOf(styled, 'water')['fill-color']).toBe('#103034');
    expect(paintOf(styled, 'highway_minor')['line-color']).toBe('#3f2d22');
    expect(paintOf(styled, 'highway_motorway_inner')['line-color']).toBe('#eb9445');
    expect(paintOf(styled, 'place_city')['text-color']).toBe('#f0d7bd');
  });

  it('builds a vintage paper palette for Cream Retro', () => {
    const styled = applyOmniTheme(baseStyle(), 'cream');
    expect((styled as unknown as { name: string }).name).toBe('Omni Cream Retro');
    expect(paintOf(styled, 'background')['background-color']).toBe('#efe4ce');
    expect(paintOf(styled, 'water')['fill-color']).toBe('#a9cbc4');
    expect(paintOf(styled, 'highway_minor')['line-color']).toBe('#fcf6ea');
    expect(paintOf(styled, 'highway_motorway_inner')['line-color']).toBe('#f0a43a');
    expect(paintOf(styled, 'place_city')['text-color']).toBe('#4a3728');
    expect(paintOf(styled, 'highway_name_other')['text-color']).toBe('#443324');
    expect(paintOf(styled, 'place_city')['text-halo-color']).toBe('#f5ecd9');
  });

  it('keeps non-colour paint properties such as road widths intact', () => {
    const styled = applyOmniTheme(baseStyle());
    expect(paintOf(styled, 'highway_major_inner')['line-width']).toBe(4);
    expect(paintOf(styled, 'highway_name_other')['text-halo-width']).toBe(1.2);
  });

  it('drops the wood sprite pattern so the solid park colour shows', () => {
    const styled = applyOmniTheme(baseStyle());
    const wood = paintOf(styled, 'landcover_wood');
    expect(wood['fill-pattern']).toBeUndefined();
    expect(wood['fill-color']).toBe('#0a2440');
    expect(wood['fill-opacity']).toBeDefined();
  });

  it('does not mutate the fetched base style', () => {
    const base = baseStyle();
    const before = JSON.stringify(base);
    applyOmniTheme(base);
    expect(JSON.stringify(base)).toBe(before);
  });

  it('tolerates a style with a different layer set', () => {
    const minimal = {
      version: 8,
      sources: {},
      layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#000' } }],
    } as unknown as StyleSpecification;
    expect(() => applyOmniTheme(minimal)).not.toThrow();
  });

  it('has a sensible default map view for the demo city', () => {
    expect(DEFAULT_MAP_CENTER).toEqual([77.5946, 12.9716]);
    expect(DEFAULT_MAP_ZOOM).toBeGreaterThan(10);
    expect(DEFAULT_MAP_ZOOM).toBeLessThan(15);
  });
});
