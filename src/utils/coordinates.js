import gcoord from 'gcoord';
import { JingWeiDu, Sheng } from './constant.js';

const outsideMainland = new Set(['海外', '臺灣', '台湾', '香港', '澳門', '澳门']);

function mapSystem(style) {
  return style === 'gaode' || style === 'gaode_satellite' ? gcoord.GCJ02 : gcoord.WGS84;
}

// Always start from the API value, never a previously projected marker.
// Older servers return 24 fields without a CRS and use BD-09.
export function mapPoint(item, style) {
  const parts = item?.[JingWeiDu]?.split?.(',');
  if (parts?.length !== 2 || parts.some(part => !part.trim())) return null;
  const [lng, lat] = parts.map(Number);
  if (!(Math.abs(lng) <= 180 && Math.abs(lat) <= 90)) return null;
  const source = item.coordinateSystem === 'WGS84' ? gcoord.WGS84 : gcoord.BD09;
  const target = outsideMainland.has(item[Sheng]) ? gcoord.WGS84 : mapSystem(style);
  return gcoord.transform([lng, lat], source, target);
}

export function switchCenter(center, oldStyle, newStyle, points) {
  // AMap uses unshifted coordinates for language points outside the mainland.
  if (points?.length && points.every(item => outsideMainland.has(item[Sheng]))) return center;
  return gcoord.transform(center, mapSystem(oldStyle), mapSystem(newStyle));
}
