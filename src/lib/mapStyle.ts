import type { StyleSpecification } from 'maplibre-gl';

/** OpenFreeMap's public dark style: free, no API key, no registration. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/** Where the map sits before GPS knows where we are (Bengaluru, the demo city). */
export const DEFAULT_MAP_CENTER: [number, number] = [77.5946, 12.9716];
export const DEFAULT_MAP_ZOOM = 12.6;

type MutableLayer = {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

/**
 * Re-colour the OpenFreeMap dark style to match the Omni Pace cockpit:
 * deep teal-blacks, slate-blue streets, amber motorways and clear pale labels.
 * Layer ids follow the OpenMapTiles schema used by OpenFreeMap.
 */
export function applyOmniTheme(input: StyleSpecification): StyleSpecification {
  const style = structuredClone(input) as unknown as {
    name?: string;
    metadata?: Record<string, unknown>;
    layers: MutableLayer[];
  };

  style.name = 'Omni Night';
  style.metadata = { ...(style.metadata ?? {}), 'omni:theme': 'night-cockpit' };

  const byId = new Map(style.layers.map((layer) => [layer.id, layer]));

  const paint = (id: string, props: Record<string, unknown>): void => {
    const layer = byId.get(id);
    if (!layer) return;
    layer.paint = { ...(layer.paint ?? {}), ...props };
  };

  const removePaint = (id: string, key: string): void => {
    const layer = byId.get(id);
    if (!layer?.paint) return;
    delete layer.paint[key];
  };

  // --- ground, water, green ------------------------------------------------
  paint('background', { 'background-color': '#071014' });
  paint('water', { 'fill-color': '#0a2832' });
  paint('landcover_ice_shelf', { 'fill-color': '#0b171c' });
  paint('landcover_glacier', { 'fill-color': '#0d1c21' });
  paint('landuse_residential', { 'fill-color': '#0c171c', 'fill-opacity': 0.55 });
  removePaint('landcover_wood', 'fill-pattern');
  paint('landcover_wood', {
    'fill-color': '#0f231d',
    'fill-opacity': ['interpolate', ['exponential', 0.3], ['zoom'], 8, 0, 10, 0.9, 13, 0.5],
  });
  paint('landuse_park', { 'fill-color': '#0f251f' });
  paint('waterway', { 'line-color': '#133b45' });
  paint('water_name', { 'text-color': '#78b4b8', 'text-halo-color': '#061015' });

  // --- built environment ---------------------------------------------------
  paint('building', { 'fill-color': '#101c22', 'fill-outline-color': '#1d3037' });
  paint('aeroway-area', { 'fill-color': '#0a1519' });
  paint('aeroway-taxiway', { 'line-color': '#1a2c33' });
  paint('aeroway-runway-casing', { 'line-color': '#0b1519' });
  paint('aeroway-runway', { 'line-color': '#21363d' });
  paint('road_area_pier', { 'fill-color': '#091419' });
  paint('road_pier', { 'line-color': '#192a31' });

  // --- roads: quiet minor streets, slate majors, amber motorways -----------
  paint('highway_path', { 'line-color': '#23373f' });
  paint('highway_minor', { 'line-color': '#22363e', 'line-opacity': 0.95 });
  paint('highway_major_casing', { 'line-color': '#050b0e' });
  paint('highway_major_inner', { 'line-color': '#3e5b65' });
  paint('highway_major_subtle', { 'line-color': '#1d333a' });
  paint('highway_motorway_casing', { 'line-color': '#2b1c0d' });
  paint('highway_motorway_inner', { 'line-color': '#e0953c' });
  paint('highway_motorway_subtle', { 'line-color': '#3d2b18' });
  paint('road_oneway', { 'icon-opacity': 0.42 });
  paint('road_oneway_opposite', { 'icon-opacity': 0.42 });

  // --- railways ------------------------------------------------------------
  paint('railway_transit', { 'line-color': '#24383f' });
  paint('railway_minor', { 'line-color': '#24383f' });
  paint('railway', { 'line-color': '#24383f' });
  paint('railway_transit_dashline', { 'line-color': '#0a1317' });
  paint('railway_minor_dashline', { 'line-color': '#0a1317' });
  paint('railway_dashline', { 'line-color': '#0a1317' });

  // --- labels --------------------------------------------------------------
  paint('highway_name_other', {
    'text-color': '#c5d0d1',
    'text-halo-color': '#061014',
    'text-halo-width': 1.2,
    'text-halo-blur': 0.3,
  });
  paint('highway_name_motorway', {
    'text-color': '#f2c17c',
    'text-halo-color': '#180f07',
    'text-halo-width': 1.3,
    'text-halo-blur': 0.2,
  });

  paint('boundary_state', { 'line-color': '#2a4048' });
  paint('boundary_country_z0-4', { 'line-color': '#39525b' });
  paint('boundary_country_z5-', { 'line-color': '#39525b' });

  const placeLabel = (id: string, color: string, haloWidth = 1.2): void => {
    paint(id, {
      'text-color': color,
      'text-halo-color': '#061014',
      'text-halo-width': haloWidth,
    });
  };
  placeLabel('place_other', '#7d9297');
  placeLabel('place_suburb', '#93a8ad');
  placeLabel('place_village', '#a8b9bc');
  placeLabel('place_town', '#a8b9bc');
  placeLabel('place_city', '#d1dddd');
  placeLabel('place_city_large', '#e6efee');
  placeLabel('place_state', '#9bb1b6');
  placeLabel('place_country_other', '#9fb4b8', 1.4);
  placeLabel('place_country_minor', '#9fb4b8', 1.4);
  placeLabel('place_country_major', '#9fb4b8', 1.4);

  return style as unknown as StyleSpecification;
}
