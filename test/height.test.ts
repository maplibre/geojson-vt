import {test, expect, expectTypeOf} from 'vitest';
import {GeoJSONVT, geoJSONToTile, type GeoJSONVTOptions} from '../src';

const unitSquare: GeoJSONVTOptions = {coordinates: 'unitSquare', wrap: false, height: true};

function getGeometries(index: GeoJSONVT, z: number, x: number, y: number) {
    return index.getTile(z, x, y).features.map(feature => feature.geometry);
}

test('leaves the height out by default', () => {
    const index = new GeoJSONVT({type: 'LineString', coordinates: [[0.25, 0.5, 10], [0.75, 0.5, 20]]}, {...unitSquare, height: false});

    expect(getGeometries(index, 0, 0, 0)).toEqual([[[[1024, 2048], [3072, 2048]]]]);
});

test('returns the height of each position, and 0 for a position without one', () => {
    const index = new GeoJSONVT({type: 'GeometryCollection', geometries: [
        {type: 'Point', coordinates: [0.5, 0.5, 10]},
        {type: 'Point', coordinates: [0.5, 0.5]},
        {type: 'MultiPoint', coordinates: [[0.25, 0.25, 20], [0.75, 0.75]]},
        {type: 'LineString', coordinates: [[0.25, 0.5, 30], [0.75, 0.5]]}
    ]}, unitSquare);

    expect(getGeometries(index, 0, 0, 0)).toEqual([
        [[2048, 2048, 10]],
        [[2048, 2048, 0]],
        [[1024, 1024, 20], [3072, 3072, 0]],
        [[[1024, 2048, 30], [3072, 2048, 0]]]
    ]);
});

test('interpolates the height where a line is cut at the edge of a tile', () => {
    const index = new GeoJSONVT({type: 'LineString', coordinates: [[0.25, 0.25, 0], [0.75, 0.25, 100]]}, unitSquare);

    expect(getGeometries(index, 1, 0, 0)).toEqual([[[[2048, 2048, 0], [4160, 2048, 51.5625]]]]);
    expect(getGeometries(index, 1, 1, 0)).toEqual([[[[-64, 2048, 48.4375], [2048, 2048, 100]]]]);
});

test('keeps the height of each part of a line that lineMetrics splits', () => {
    const index = new GeoJSONVT({type: 'LineString', coordinates: [[0.25, 0.25, 0], [0.75, 0.25, 100], [0.75, 0.375, 200], [0.25, 0.375, 300]]}, {...unitSquare, lineMetrics: true});

    expect(getGeometries(index, 1, 0, 0)).toEqual([
        [[[2048, 2048, 0], [4160, 2048, 51.5625]]],
        [[[4160, 3072, 248.4375], [2048, 3072, 300]]]
    ]);
});

test('interpolates the height where a polygon is cut at the edge of a tile', () => {
    const index = new GeoJSONVT({type: 'Polygon', coordinates: [[[0.75, 0.25, 100], [0.25, 0.25, 0], [0.25, 0.75, 0], [0.75, 0.75, 100], [0.75, 0.25, 100]]]}, unitSquare);

    expect(getGeometries(index, 1, 0, 0)).toEqual([[[[4160, 2048, 51.5625], [4160, 4160, 51.5625], [2048, 4160, 0], [2048, 2048, 0], [4160, 2048, 51.5625]]]]);
});

test('gives every position of a tile the height its place on a slope has', () => {
    let seed = 1;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const getSlopeHeight = (x: number, y: number) => 100 * x + 10 * y;
    const coordinates = Array.from({length: 200}, () => {
        const [x, y] = [random(), random()];
        return [x, y, getSlopeHeight(x, y)];
    });
    const index = new GeoJSONVT({type: 'GeometryCollection', geometries: [
        {type: 'LineString', coordinates},
        {type: 'MultiLineString', coordinates: [coordinates.slice(0, 100), coordinates.slice(100)]},
        {type: 'Polygon', coordinates: [[...coordinates, coordinates[0]]]}
    ]}, {...unitSquare, lineMetrics: true, indexMaxZoom: 3, indexMaxPoints: 0});

    for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 8; y++) {
            for (const [tileX, tileY, height] of getGeometries(index, 3, x, y).flat(2) as unknown as [number, number, number][]) {
                expect(height).toBeCloseTo(getSlopeHeight((x + tileX / 4096) / 8, (y + tileY / 4096) / 8), 1);
            }
        }
    }
});

test('keeps the heights with their positions when a polygon ring is rewound', () => {
    const clockwise = [[0.25, 0.25, 1], [0.75, 0.25, 2], [0.75, 0.75, 3], [0.25, 0.75, 4], [0.25, 0.25, 1]];
    const index = new GeoJSONVT({type: 'Polygon', coordinates: [[...clockwise].reverse(), clockwise]}, unitSquare);

    expect(getGeometries(index, 0, 0, 0)).toEqual([[
        [[1024, 1024, 1], [3072, 1024, 2], [3072, 3072, 3], [1024, 3072, 4], [1024, 1024, 1]],
        [[1024, 1024, 1], [1024, 3072, 4], [3072, 3072, 3], [3072, 1024, 2], [1024, 1024, 1]]
    ]]);
});

test('keeps the heights of the positions that simplification keeps', () => {
    const index = new GeoJSONVT({type: 'LineString', coordinates: [[0.25, 0.5, 10], [0.5, 0.5001, 20], [0.75, 0.5, 30]]}, unitSquare);

    expect(getGeometries(index, 0, 0, 0)).toEqual([[[[1024, 2048, 10], [3072, 2048, 30]]]]);
});

test('keeps the heights of points copied across the antimeridian and cut at the edge of a tile', () => {
    const index = new GeoJSONVT({type: 'GeometryCollection', geometries: [
        {type: 'Point', coordinates: [-180, 0, 10]},
        {type: 'MultiPoint', coordinates: [[-180, 0, 20], [0, 0, 30], [90, 0, 40]]}
    ]}, {height: true});

    expect(getGeometries(index, 1, 1, 0)).toEqual([
        [[4096, 4096, 10]],
        [[4096, 4096, 20]],
        [[0, 4096, 30], [2048, 4096, 40]]
    ]);
});

test('returns the height of a clustered point, and 0 for a cluster', () => {
    const index = new GeoJSONVT({type: 'GeometryCollection', geometries: [
        {type: 'Point', coordinates: [0.25, 0.25, 10]},
        {type: 'Point', coordinates: [0.25, 0.25, 20]},
        {type: 'MultiPoint', coordinates: [[0.75, 0.75, 30]]}
    ]}, {...unitSquare, cluster: true, updateable: true});

    index.updateClusterOptions(true, {radius: 20});

    expect(getGeometries(index, 0, 0, 0)).toEqual([[[128, 128, 0]], [[384, 384, 30]]]);
});

test('holds the heights of a tile as 32-bit floats, and the ones of the data as they are', () => {
    const index = new GeoJSONVT({type: 'GeometryCollection', geometries: [
        {type: 'Point', coordinates: [0.5, 0.5, 0.1]},
        {type: 'MultiPoint', coordinates: [[0.25, 0.25, 0.1], [0.75, 0.75, 0.1]]},
        {type: 'LineString', coordinates: [[0.25, 0.5, 0.1], [0.75, 0.5, 0.1]]}
    ]}, {...unitSquare, updateable: true});
    const rounded = Math.fround(0.1);

    expect(getGeometries(index, 0, 0, 0)).toEqual([
        [[2048, 2048, rounded]],
        [[1024, 1024, rounded], [3072, 3072, rounded]],
        [[[1024, 2048, rounded], [3072, 2048, rounded]]]
    ]);
    expect((index.getData() as GeoJSON.FeatureCollection).features[2].geometry).toEqual({type: 'LineString', coordinates: [[0.25, 0.5, 0.1], [0.75, 0.5, 0.1]]});
});

test('getData returns the heights, after an update too', () => {
    const line: GeoJSON.Feature = {type: 'Feature', id: 'line', properties: {}, geometry: {type: 'LineString', coordinates: [[0.25, 0.5, 10], [0.75, 0.5]]}};
    const point: GeoJSON.Feature = {type: 'Feature', id: 'point', properties: {}, geometry: {type: 'Point', coordinates: [0.5, 0.5, 20]}};
    const index = new GeoJSONVT({type: 'FeatureCollection', features: [line, point]}, {...unitSquare, updateable: true});

    index.updateData({update: [{id: 'point', newGeometry: {type: 'MultiPoint', coordinates: [[0.5, 0.5, 30]]}}]});

    expect((index.getData() as GeoJSON.FeatureCollection).features.map(feature => feature.geometry)).toEqual([
        {type: 'LineString', coordinates: [[0.25, 0.5, 10], [0.75, 0.5, 0]]},
        {type: 'MultiPoint', coordinates: [[0.5, 0.5, 30]]}
    ]);
    expect(getGeometries(index, 0, 0, 0)).toEqual([[[[1024, 2048, 10], [3072, 2048, 0]]], [[2048, 2048, 30]]]);
});

test('geoJSONToTile returns the heights', () => {
    const tile = geoJSONToTile({type: 'LineString', coordinates: [[0.25, 0.25, 0], [0.75, 0.25, 100]]}, 1, 0, 0, {...unitSquare, clip: true});

    expect(tile.features.map(feature => feature.geometry)).toEqual([[[[2048, 2048, 0], [4160, 2048, 51.5625]]]]);
});

test('types a position with its height only when the option is on', () => {
    const line: GeoJSON.LineString = {type: 'LineString', coordinates: [[0.25, 0.5, 10], [0.75, 0.5, 20]]};

    expectTypeOf(new GeoJSONVT(line).getTile(0, 0, 0).features[0].geometry).toEqualTypeOf<[number, number][] | [number, number][][]>();
    expectTypeOf(new GeoJSONVT(line, unitSquare).getTile(0, 0, 0).features[0].geometry).toEqualTypeOf<[number, number][] | [number, number][][]>();
    expectTypeOf(new GeoJSONVT(line, {height: true}).getTile(0, 0, 0).features[0].geometry).toEqualTypeOf<[number, number, number][] | [number, number, number][][]>();
    expectTypeOf(geoJSONToTile(line, 0, 0, 0).features[0].geometry).toEqualTypeOf<[number, number][] | [number, number][][]>();
    expectTypeOf(geoJSONToTile(line, 0, 0, 0, {height: true}).features[0].geometry).toEqualTypeOf<[number, number, number][] | [number, number, number][][]>();
});
