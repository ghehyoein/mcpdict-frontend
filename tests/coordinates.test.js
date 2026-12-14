import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapPoint, switchCenter } from '../src/utils/coordinates.js';

const beijing = { 經緯度: '116.388680,39.885030', coordinateSystem: 'WGS84', 省: '北京' };
const wgs = [116.388680, 39.885030];
const gcj = [116.394917, 39.886429];
function close(actual, expected) {
  assert.ok(actual.every((v, i) => Math.abs(v - expected[i]) < 0.000002));
}

test('new and legacy Beijing coordinates align on each tile provider', () => {
  for (const point of [beijing, { 經緯度: '116.401314,39.892769' }]) {
    for (const style of ['gaode', 'gaode_satellite']) close(mapPoint(point, style), gcj);
    for (const style of ['tianditu', 'tianditu_img', 'maptiler', 'arcgis']) close(mapPoint(point, style), wgs);
  }
  assert.equal(beijing.經緯度, '116.388680,39.885030');
});

test('switching styles preserves the geographic center', () => {
  const center = switchCenter(gcj, 'gaode', 'tianditu', [beijing]);
  close(center, wgs);
  close(switchCenter(center, 'tianditu', 'gaode_satellite', [beijing]), gcj);
  assert.deepEqual(switchCenter(gcj, 'gaode', 'gaode_satellite', [beijing]), gcj);
});

test('skip invalid values and avoid GCJ offset for overseas locations', () => {
  for (const 經緯度 of [undefined, '', ' ,34', '40,', 'a,b', '39,116', '181,30', '1,2,3']) {
    assert.equal(mapPoint({ 經緯度 }, 'gaode'), null);
  }
  const abroad = { 經緯度: '74.080212,42.877854', coordinateSystem: 'WGS84', 省: '海外' };
  const coords = [74.080212, 42.877854];
  assert.deepEqual(mapPoint(abroad, 'gaode'), coords);
  assert.deepEqual(switchCenter(coords, 'gaode', 'tianditu', [abroad]), coords);
});
