import type { StyleSpecification } from 'maplibre-gl';

/** OpenFreeMap's public dark base style: free, no API key, no registration. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/** Where the map sits before GPS knows where we are (Bengaluru, the demo city). */
export const DEFAULT_MAP_CENTER: [number, number] = [77.5946, 12.9716];
export const DEFAULT_MAP_ZOOM = 12.6;

export type ThemeName = 'titan' | 'crystal' | 'clay' | 'cream';

interface MapPalette {
  name: string;
  background: string;
  water: string;
  iceShelf: string;
  glacier: string;
  residential: string;
  wood: string;
  park: string;
  waterway: string;
  waterLabel: string;
  waterHalo: string;
  building: string;
  buildingOutline: string;
  airportArea: string;
  taxiway: string;
  runwayCasing: string;
  runway: string;
  pierArea: string;
  pier: string;
  path: string;
  minorRoad: string;
  minorOpacity: number;
  majorCasing: string;
  majorInner: string;
  majorSubtle: string;
  motorwayCasing: string;
  motorwayInner: string;
  motorwaySubtle: string;
  rail: string;
  railDash: string;
  roadLabel: string;
  roadHalo: string;
  motorwayLabel: string;
  motorwayHalo: string;
  boundaryState: string;
  boundaryCountry: string;
  placeOther: string;
  placeSuburb: string;
  placeVillage: string;
  placeTown: string;
  placeCity: string;
  placeCityLarge: string;
  placeState: string;
  placeCountry: string;
}

const WOOD_OPACITY = ['interpolate', ['exponential', 0.3], ['zoom'], 8, 0, 10, 0.9, 13, 0.5];

const PALETTES: Record<ThemeName, MapPalette> = {
  /** Default: polished cobalt night, steel-blue streets, ice-white labels. */
  titan: {
    name: 'Omni Titan Blue',
    background: '#061127',
    water: '#0a2c5e',
    iceShelf: '#071a33',
    glacier: '#0a1f3b',
    residential: '#081930',
    wood: '#0a2440',
    park: '#0b2846',
    waterway: '#16548f',
    waterLabel: '#8fc6ff',
    waterHalo: '#04101f',
    building: '#0b1d38',
    buildingOutline: '#1b3d68',
    airportArea: '#07152a',
    taxiway: '#1a3b63',
    runwayCasing: '#071326',
    runway: '#2a4f7d',
    pierArea: '#07152a',
    pier: '#1b3a60',
    path: '#204773',
    minorRoad: '#234c7d',
    minorOpacity: 0.92,
    majorCasing: '#030b17',
    majorInner: '#4a75b0',
    majorSubtle: '#1b3a61',
    motorwayCasing: '#0b1c38',
    motorwayInner: '#9dc9ff',
    motorwaySubtle: '#2a4c7b',
    rail: '#22446e',
    railDash: '#08172c',
    roadLabel: '#e4efff',
    roadHalo: '#04101f',
    motorwayLabel: '#cfe6ff',
    motorwayHalo: '#07162b',
    boundaryState: '#2c5788',
    boundaryCountry: '#3d6ea6',
    placeOther: '#86a3c8',
    placeSuburb: '#a7c2e6',
    placeVillage: '#bbd4f2',
    placeTown: '#bbd4f2',
    placeCity: '#e1edff',
    placeCityLarge: '#f7fbff',
    placeState: '#b4cfee',
    placeCountry: '#b4cfee',
  },

  /** Deep sapphire glass, icy highways and pale blue labels. */
  crystal: {
    name: 'Omni Crystal Night',
    background: '#040b18',
    water: '#082341',
    iceShelf: '#071728',
    glacier: '#0a1c31',
    residential: '#081628',
    wood: '#0a2035',
    park: '#0a2338',
    waterway: '#124067',
    waterLabel: '#7cc8f5',
    waterHalo: '#030b16',
    building: '#0b1a2e',
    buildingOutline: '#19365a',
    airportArea: '#06111f',
    taxiway: '#18324f',
    runwayCasing: '#071322',
    runway: '#203d5f',
    pierArea: '#06111f',
    pier: '#162e49',
    path: '#1b3655',
    minorRoad: '#1c3a5b',
    minorOpacity: 0.95,
    majorCasing: '#020812',
    majorInner: '#3c6ea3',
    majorSubtle: '#16304f',
    motorwayCasing: '#071a31',
    motorwayInner: '#6fcbff',
    motorwaySubtle: '#1f4b77',
    rail: '#1d3b5d',
    railDash: '#061221',
    roadLabel: '#d4e8ff',
    roadHalo: '#020a16',
    motorwayLabel: '#c4ecff',
    motorwayHalo: '#04101f',
    boundaryState: '#214565',
    boundaryCountry: '#2e5b86',
    placeOther: '#7c9bbd',
    placeSuburb: '#98b8da',
    placeVillage: '#aecbe6',
    placeTown: '#aecbe6',
    placeCity: '#d6e7fa',
    placeCityLarge: '#eef7ff',
    placeState: '#a5c5e5',
    placeCountry: '#a5c5e5',
  },

  /** Terracotta dusk: warm umber blocks, sage parks, teal water and orange highways. */
  clay: {
    name: 'Omni Adventure Clay',
    background: '#160d09',
    water: '#103034',
    iceShelf: '#1a110c',
    glacier: '#1d130e',
    residential: '#1a100c',
    wood: '#242012',
    park: '#292315',
    waterway: '#1b4242',
    waterLabel: '#8ccbc1',
    waterHalo: '#110a07',
    building: '#22150f',
    buildingOutline: '#3c271b',
    airportArea: '#150e0a',
    taxiway: '#3a281d',
    runwayCasing: '#120b08',
    runway: '#4e3727',
    pierArea: '#140d09',
    pier: '#38271d',
    path: '#3b2b21',
    minorRoad: '#3f2d22',
    minorOpacity: 0.95,
    majorCasing: '#0e0805',
    majorInner: '#7d5339',
    majorSubtle: '#443024',
    motorwayCasing: '#2a150c',
    motorwayInner: '#eb9445',
    motorwaySubtle: '#4f301c',
    rail: '#3c2b22',
    railDash: '#150e0a',
    roadLabel: '#f4dfc8',
    roadHalo: '#160d08',
    motorwayLabel: '#ffd28b',
    motorwayHalo: '#2a1409',
    boundaryState: '#4c372a',
    boundaryCountry: '#634938',
    placeOther: '#a58a75',
    placeSuburb: '#bfa28b',
    placeVillage: '#d0b39a',
    placeTown: '#d0b39a',
    placeCity: '#f0d7bd',
    placeCityLarge: '#fff0dc',
    placeState: '#c8ac93',
    placeCountry: '#c8ac93',
  },

  /** Vintage paper map: cream land, olive parks, teal water and retro-orange motorways. */
  cream: {
    name: 'Omni Cream Retro',
    background: '#efe4ce',
    water: '#a9cbc4',
    iceShelf: '#f3e9d5',
    glacier: '#f2e7d2',
    residential: '#eadcc4',
    wood: '#d7d1a5',
    park: '#dad3a5',
    waterway: '#86b5ac',
    waterLabel: '#3f7e79',
    waterHalo: '#f5ecd9',
    building: '#e4d3b8',
    buildingOutline: '#c8b391',
    airportArea: '#eadcc4',
    taxiway: '#dac5a4',
    runwayCasing: '#bda483',
    runway: '#f0e2cb',
    pierArea: '#e9dcc4',
    pier: '#d7c1a0',
    path: '#cdb794',
    minorRoad: '#fcf6ea',
    minorOpacity: 1,
    majorCasing: '#b89e80',
    majorInner: '#fffaf0',
    majorSubtle: '#d8c5a8',
    motorwayCasing: '#8b4b2b',
    motorwayInner: '#f0a43a',
    motorwaySubtle: '#d6b489',
    rail: '#b9a78c',
    railDash: '#f3e9d6',
    roadLabel: '#443324',
    roadHalo: '#f5ecd9',
    motorwayLabel: '#8a3d1c',
    motorwayHalo: '#f5ecd9',
    boundaryState: '#c1ad8f',
    boundaryCountry: '#a68d6f',
    placeOther: '#8a7662',
    placeSuburb: '#7a6551',
    placeVillage: '#6b5744',
    placeTown: '#6b5744',
    placeCity: '#4a3728',
    placeCityLarge: '#2f2118',
    placeState: '#6f5a47',
    placeCountry: '#6f5a47',
  },
};

type MutableLayer = {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

/**
 * Re-colour the OpenFreeMap dark style for one of the four cockpit themes.
 * Layer ids follow the OpenMapTiles schema used by OpenFreeMap; unknown ids
 * are skipped, so small upstream style changes won't break the map.
 */
export function applyOmniTheme(
  input: StyleSpecification,
  theme: ThemeName = 'titan',
): StyleSpecification {
  const palette = PALETTES[theme] ?? PALETTES.titan;
  const style = structuredClone(input) as unknown as {
    name?: string;
    metadata?: Record<string, unknown>;
    layers: MutableLayer[];
  };

  style.name = palette.name;
  style.metadata = { ...(style.metadata ?? {}), 'omni:theme': theme };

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
  paint('background', { 'background-color': palette.background });
  paint('water', { 'fill-color': palette.water });
  paint('landcover_ice_shelf', { 'fill-color': palette.iceShelf });
  paint('landcover_glacier', { 'fill-color': palette.glacier });
  paint('landuse_residential', { 'fill-color': palette.residential, 'fill-opacity': 0.55 });
  removePaint('landcover_wood', 'fill-pattern');
  paint('landcover_wood', { 'fill-color': palette.wood, 'fill-opacity': WOOD_OPACITY });
  paint('landuse_park', { 'fill-color': palette.park });
  paint('waterway', { 'line-color': palette.waterway });
  paint('water_name', { 'text-color': palette.waterLabel, 'text-halo-color': palette.waterHalo });

  // --- built environment ---------------------------------------------------
  paint('building', { 'fill-color': palette.building, 'fill-outline-color': palette.buildingOutline });
  paint('aeroway-area', { 'fill-color': palette.airportArea });
  paint('aeroway-taxiway', { 'line-color': palette.taxiway });
  paint('aeroway-runway-casing', { 'line-color': palette.runwayCasing });
  paint('aeroway-runway', { 'line-color': palette.runway });
  paint('road_area_pier', { 'fill-color': palette.pierArea });
  paint('road_pier', { 'line-color': palette.pier });

  // --- roads: quiet minor streets, slate majors, bright motorways ----------
  paint('highway_path', { 'line-color': palette.path });
  paint('highway_minor', { 'line-color': palette.minorRoad, 'line-opacity': palette.minorOpacity });
  paint('highway_major_casing', { 'line-color': palette.majorCasing });
  paint('highway_major_inner', { 'line-color': palette.majorInner });
  paint('highway_major_subtle', { 'line-color': palette.majorSubtle });
  paint('highway_motorway_casing', { 'line-color': palette.motorwayCasing });
  paint('highway_motorway_inner', { 'line-color': palette.motorwayInner });
  paint('highway_motorway_subtle', { 'line-color': palette.motorwaySubtle });
  paint('road_oneway', { 'icon-opacity': 0.42 });
  paint('road_oneway_opposite', { 'icon-opacity': 0.42 });

  // --- railways ------------------------------------------------------------
  paint('railway_transit', { 'line-color': palette.rail });
  paint('railway_minor', { 'line-color': palette.rail });
  paint('railway', { 'line-color': palette.rail });
  paint('railway_transit_dashline', { 'line-color': palette.railDash });
  paint('railway_minor_dashline', { 'line-color': palette.railDash });
  paint('railway_dashline', { 'line-color': palette.railDash });

  // --- labels --------------------------------------------------------------
  paint('highway_name_other', {
    'text-color': palette.roadLabel,
    'text-halo-color': palette.roadHalo,
    'text-halo-width': 1.2,
    'text-halo-blur': 0.3,
  });
  paint('highway_name_motorway', {
    'text-color': palette.motorwayLabel,
    'text-halo-color': palette.motorwayHalo,
    'text-halo-width': 1.3,
    'text-halo-blur': 0.2,
  });

  paint('boundary_state', { 'line-color': palette.boundaryState });
  paint('boundary_country_z0-4', { 'line-color': palette.boundaryCountry });
  paint('boundary_country_z5-', { 'line-color': palette.boundaryCountry });

  const placeLabel = (id: string, color: string, haloWidth = 1.2): void => {
    paint(id, {
      'text-color': color,
      'text-halo-color': palette.roadHalo,
      'text-halo-width': haloWidth,
    });
  };
  placeLabel('place_other', palette.placeOther);
  placeLabel('place_suburb', palette.placeSuburb);
  placeLabel('place_village', palette.placeVillage);
  placeLabel('place_town', palette.placeTown);
  placeLabel('place_city', palette.placeCity);
  placeLabel('place_city_large', palette.placeCityLarge);
  placeLabel('place_state', palette.placeState);
  placeLabel('place_country_other', palette.placeCountry, 1.4);
  placeLabel('place_country_minor', palette.placeCountry, 1.4);
  placeLabel('place_country_major', palette.placeCountry, 1.4);

  return style as unknown as StyleSpecification;
}
