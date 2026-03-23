/**
 * Generate Louisiana parish SVG paths from Census GeoJSON
 * Louisiana FIPS state code: 22
 */

import { geoPath, geoMercator } from 'd3-geo';
import { writeFileSync } from 'fs';

const GEOJSON_URL = 'https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json';

async function generateParishes() {
  console.log('Fetching county GeoJSON...');
  const response = await fetch(GEOJSON_URL);
  const geojson = await response.json();
  
  // Filter to Louisiana parishes (state FIPS = 22)
  const laFeatures = geojson.features.filter(f => f.properties.STATE === '22');
  console.log(`Found ${laFeatures.length} Louisiana parishes`);
  
  // Calculate bounds for Louisiana
  let minLon = Infinity, maxLon = -Infinity;
  let minLat = Infinity, maxLat = -Infinity;
  
  laFeatures.forEach(feature => {
    const coords = feature.geometry.type === 'MultiPolygon' 
      ? feature.geometry.coordinates.flat(2) 
      : feature.geometry.coordinates.flat(1);
    coords.forEach(([lon, lat]) => {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    });
  });
  
  console.log(`Bounds: lon [${minLon.toFixed(2)}, ${maxLon.toFixed(2)}], lat [${minLat.toFixed(2)}, ${maxLat.toFixed(2)}]`);
  
  // Create projection centered on Louisiana
  const width = 500;
  const height = 400;
  const padding = 10;
  
  const projection = geoMercator()
    .center([(minLon + maxLon) / 2, (minLat + maxLat) / 2])
    .scale(1)
    .translate([0, 0]);
  
  const pathGenerator = geoPath().projection(projection);
  
  // Calculate scale to fit
  let bounds = [[Infinity, Infinity], [-Infinity, -Infinity]];
  laFeatures.forEach(feature => {
    const b = pathGenerator.bounds(feature);
    bounds[0][0] = Math.min(bounds[0][0], b[0][0]);
    bounds[0][1] = Math.min(bounds[0][1], b[0][1]);
    bounds[1][0] = Math.max(bounds[1][0], b[1][0]);
    bounds[1][1] = Math.max(bounds[1][1], b[1][1]);
  });
  
  const bWidth = bounds[1][0] - bounds[0][0];
  const bHeight = bounds[1][1] - bounds[0][1];
  const scale = 0.95 / Math.max(bWidth / (width - padding * 2), bHeight / (height - padding * 2));
  const translate = [
    (width - scale * (bounds[1][0] + bounds[0][0])) / 2,
    (height - scale * (bounds[1][1] + bounds[0][1])) / 2
  ];
  
  projection.scale(scale).translate(translate);
  
  // Generate parish data
  const parishes = laFeatures.map(feature => {
    const name = feature.properties.NAME;
    const id = name.toLowerCase().replace(/[^a-z]/g, '');
    const d = pathGenerator(feature);
    return { id, name, d };
  }).sort((a, b) => a.name.localeCompare(b.name));
  
  console.log('\nParishes:');
  parishes.forEach(p => console.log(`  ${p.name}`));
  
  // Generate TypeScript output
  const output = `/**
 * Louisiana Parish Map Data
 * Generated from US Census Bureau TIGER/Line data
 * All 64 Louisiana parishes with SVG paths
 * ViewBox: 0 0 ${width} ${height}
 */

export interface Parish {
  id: string;
  name: string;
  d: string;
}

export const PARISHES: Parish[] = [
${parishes.map(p => `  { id: '${p.id}', name: '${p.name}', d: '${p.d}' }`).join(',\n')}
];

export const VIEWBOX = '0 0 ${width} ${height}';
`;

  const outPath = './src/data/louisianaParishes.ts';
  writeFileSync(outPath, output);
  console.log(`\nWritten to ${outPath}`);
}

generateParishes().catch(console.error);
