import {mercatorWorldCoordinateHelper, type WorldCoordinateHelper} from './world-coordinate-helper';
import type {GeoJSONVTInternalFeature, GeoJSONVTSourceCoords} from './definitions';
import {isHole, toElevationIndex} from './feature';

/**
 * Converts internal source features back to GeoJSON format.
 */
export function convertToGeoJSON(source: GeoJSONVTInternalFeature[], worldCoordinateHelper: WorldCoordinateHelper = mercatorWorldCoordinateHelper): GeoJSON.GeoJSON {
    const geojson: GeoJSON.GeoJSON = {
        type: 'FeatureCollection',
        features: source.map(feature => featureToGeoJSON(feature, worldCoordinateHelper))
    };

    return geojson;
}

/**
 * Converts a single internal feature to GeoJSON format.
 */
export function featureToGeoJSON(feature: GeoJSONVTInternalFeature, worldCoordinateHelper: WorldCoordinateHelper = mercatorWorldCoordinateHelper): GeoJSON.Feature {
    const geojsonFeature: GeoJSON.Feature = {
        type: 'Feature',
        geometry: geometryToGeoJSON(feature, worldCoordinateHelper),
        properties: feature.tags
    };
    if (feature.id != null) {
        geojsonFeature.id = feature.id;
    }

    return geojsonFeature;
}

/**
 * Converts a single internal feature geometry to GeoJSON format.
 */
function geometryToGeoJSON(feature: GeoJSONVTInternalFeature, worldCoordinateHelper: WorldCoordinateHelper): GeoJSON.Geometry {
    switch (feature.type) {
        case 'Point':
            return {
                type: feature.type,
                coordinates: toPosition(worldCoordinateHelper.unprojectX(feature.x), worldCoordinateHelper.unprojectY(feature.y), feature.elevation)
            };
        case 'MultiPoint':
            return {
                type: feature.type,
                coordinates: unprojectPoints(feature.geometry, feature.worldOffset, 0, feature.geometry.length, worldCoordinateHelper, feature.elevations)
            };
        case 'LineString':
            return {
                type: feature.type,
                coordinates: unprojectRings(feature.geometry, feature.worldOffset, worldCoordinateHelper, feature.elevations)[0]
            };
        case 'MultiLineString':
        case 'Polygon':
            return {
                type: feature.type,
                coordinates: unprojectRings(feature.geometry, feature.worldOffset, worldCoordinateHelper, feature.elevations)
            };
        case 'MultiPolygon':
            return {
                type: feature.type,
                coordinates: unprojectPolygons(feature.geometry, feature.worldOffset, worldCoordinateHelper, feature.elevations)
            };
    }
}

function unprojectRings(coords: GeoJSONVTSourceCoords, offset: number, worldCoordinateHelper: WorldCoordinateHelper, elevations?: Float64Array): GeoJSON.Position[][] {
    const rings: GeoJSON.Position[][] = [];

    for (let i = 0; i < coords.length;) {
        const ringEnd = i + 2 + coords[i] * 3;
        rings.push(unprojectPoints(coords, offset, i + 2, ringEnd, worldCoordinateHelper, elevations));
        i = ringEnd;
    }

    return rings;
}

/**
 * The rings in groups of one polygon each, where a ring with a negative size is a hole of the polygon before it.
 */
function unprojectPolygons(coords: GeoJSONVTSourceCoords, offset: number, worldCoordinateHelper: WorldCoordinateHelper, elevations?: Float64Array): GeoJSON.Position[][][] {
    const polygons: GeoJSON.Position[][][] = [];

    for (let i = 0; i < coords.length;) {
        const ringEnd = i + 2 + coords[i] * 3;
        const ring = unprojectPoints(coords, offset, i + 2, ringEnd, worldCoordinateHelper, elevations);
        if (!isHole(coords[i + 1]) || !polygons.length) {
            polygons.push([ring]);
        } else {
            polygons[polygons.length - 1].push(ring);
        }
        i = ringEnd;
    }

    return polygons;
}

/**
 * @param offset - what to add to every x of `coords`
 */
function unprojectPoints(coords: GeoJSONVTSourceCoords, offset: number, start: number, end: number, worldCoordinateHelper: WorldCoordinateHelper, elevations?: Float64Array): GeoJSON.Position[] {
    const result: GeoJSON.Position[] = [];

    for (let i = start; i < end; i += 3) {
        result.push(toPosition(worldCoordinateHelper.unprojectX(coords[i] + offset), worldCoordinateHelper.unprojectY(coords[i + 1]), elevations?.[toElevationIndex(i)]));
    }

    return result;
}

function toPosition(x: number, y: number, elevation?: number): GeoJSON.Position {
    return elevation === undefined ? [x, y] : [x, y, elevation];
}
