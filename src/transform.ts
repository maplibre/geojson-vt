import type { GeoJSONVTFeature, GeoJSONVTInternalTile, GeoJSONVTInternalTileFeature, GeoJSONVTPosition, GeoJSONVTTile, GeoJSONVTTileCoords } from "./definitions";
import { toPosition } from "./feature";

/**
 * Turns a stored tile, which keeps its coordinates in flat arrays, into the tile `getTile` returns,
 * with every position as an `[x, y]` pair, or `[x, y, elevation]` when the tile has elevations. The stored tile
 * stays as it is.
 * @param tile - the stored tile
 * @returns a new tile with the coordinates as positions
 */
export function transformTile(tile: GeoJSONVTInternalTile): GeoJSONVTTile<GeoJSONVTPosition> {
    const features: GeoJSONVTFeature<GeoJSONVTPosition>[] = [];
    for (const feature of tile.features) {
        features.push(transformFeature(feature));
    }

    return {features};
}

function transformFeature(feature: GeoJSONVTInternalTileFeature): GeoJSONVTFeature<GeoJSONVTPosition> {
    let transformed: GeoJSONVTFeature<GeoJSONVTPosition>;
    if (feature.type === 4) {
        transformed = {type: 1, tags: feature.tags, geometry: [toPosition(feature.x, feature.y, feature.elevation)]};
    } else if (feature.type === 1) {
        transformed = {type: 1, tags: feature.tags, geometry: toPositions(feature.geometry, feature.elevations)};
    } else {
        const geometry: GeoJSONVTPosition[][] = [];
        for (let i = 0; i < feature.geometry.length; i++) {
            geometry.push(toPositions(feature.geometry[i], feature.elevations?.[i]));
        }
        transformed = {type: feature.type, tags: feature.tags, geometry};
    }
    if (feature.id !== undefined) {
        transformed.id = feature.id;
    }

    return transformed;
}

function toPositions(coords: GeoJSONVTTileCoords, elevations?: Float32Array): GeoJSONVTPosition[] {
    const positions: GeoJSONVTPosition[] = [];
    for (let i = 0; i < coords.length; i += 2) {
        positions.push(elevations ? [coords[i], coords[i + 1], elevations[i / 2]] : [coords[i], coords[i + 1]]);
    }

    return positions;
}
