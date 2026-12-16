import {describe, test, expect} from 'vitest';
import Point from '@mapbox/point-geometry';
import {VectorTile} from '@mapbox/vector-tile';
import {PbfReader} from 'pbf';
import {fromVectorTileJs} from '@maplibre/vt-pbf';
import {GeoJSONVT} from './geojsonvt';
import {toVectorTile} from './vector-tile';

const features: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: [
        {type: 'Feature', id: 1, properties: {name: 'point', rank: 3}, geometry: {type: 'Point', coordinates: [10, 10]}},
        {type: 'Feature', id: 2, properties: {name: 'line'}, geometry: {type: 'LineString', coordinates: [[-20, -20], [20, 20]]}},
        {type: 'Feature', id: 3, properties: null, geometry: {type: 'Polygon', coordinates: [[[-30, -30], [-30, 30], [30, 30], [30, -30], [-30, -30]]]}}
    ]
};

function collectionOf(feature: GeoJSON.Feature): GeoJSON.FeatureCollection {
    return {type: 'FeatureCollection', features: [feature]};
}

describe('toVectorTile', () => {
    test('reads like the vector tile it encodes to', () => {
        const index = new GeoJSONVT(features, {extent: 4096});
        const view = toVectorTile({shapes: index.getTile(0, 0, 0)!}, {extent: 4096});

        const decoded = new VectorTile(new PbfReader(fromVectorTileJs(view)));

        const layer = view.layers.shapes!;
        const decodedLayer = decoded.layers.shapes!;
        expect(layer).toMatchObject({name: 'shapes', version: 2, extent: 4096, length: 3});
        expect(decodedLayer).toMatchObject({name: 'shapes', version: 2, extent: 4096, length: 3});
        for (let i = 0; i < layer.length; i++) {
            const feature = layer.feature(i);
            const decodedFeature = decodedLayer.feature(i);
            expect(feature.type).toBe(decodedFeature.type);
            expect(feature.id).toBe(decodedFeature.id);
            expect(feature.properties).toEqual(decodedFeature.properties);
            expect(feature.loadGeometry()).toEqual(decodedFeature.loadGeometry());
        }
    });

    test('gives the heights of each position when the index keeps them', () => {
        const index = new GeoJSONVT(collectionOf(
            {type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: [[-10, 0, 100], [10, 0, 300]]}}
        ), {height: true});

        const feature = toVectorTile({lines: index.getTile(0, 0, 0)!}).layers.lines!.feature(0);

        expect(feature.loadGeometry()).toEqual([[new Point(1934, 2048), new Point(2162, 2048)]]);
        expect(feature.loadHeights()).toEqual([[100, 300]]);
    });

    test('gives the heights of points as a single ring', () => {
        const index = new GeoJSONVT(collectionOf(
            {type: 'Feature', properties: {}, geometry: {type: 'MultiPoint', coordinates: [[-10, 0, 100], [10, 0, 300]]}}
        ), {height: true});

        const feature = toVectorTile({points: index.getTile(0, 0, 0)!}).layers.points!.feature(0);

        expect(feature.loadHeights()).toEqual([[100, 300]]);
    });

    test('gives no heights when the index drops them', () => {
        const index = new GeoJSONVT(collectionOf(
            {type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: [[-10, 0, 100], [10, 0, 300]]}}
        ));

        const feature = toVectorTile({lines: index.getTile(0, 0, 0)!}).layers.lines!.feature(0);

        expect(feature.loadHeights()).toBeUndefined();
    });

    test('reads a numeric string id as a number and drops any other id', () => {
        const index = new GeoJSONVT({
            type: 'FeatureCollection',
            features: [
                {type: 'Feature', id: '42', properties: {}, geometry: {type: 'Point', coordinates: [0, 0]}},
                {type: 'Feature', id: 'road', properties: {}, geometry: {type: 'Point', coordinates: [1, 1]}}
            ]
        });

        const layer = toVectorTile({points: index.getTile(0, 0, 0)!}).layers.points!;

        expect(layer.feature(0).id).toBe(42);
        expect(layer.feature(1).id).toBeUndefined();
    });

    test('throws when asked for a feature the layer does not have', () => {
        const index = new GeoJSONVT(collectionOf({type: 'Feature', properties: {}, geometry: {type: 'Point', coordinates: [0, 0]}}));

        const layer = toVectorTile({points: index.getTile(0, 0, 0)!}).layers.points!;

        expect(() => layer.feature(1)).toThrow('feature index out of bounds');
    });
});
