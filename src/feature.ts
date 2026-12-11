import type { GeoJSONVTInternalFeature, GeoJSONVTInternalPointFeature, GeoJSONVTPosition, GeoJSONVTSourceCoords } from "./definitions";

type GeometryFeature = Exclude<GeoJSONVTInternalFeature, GeoJSONVTInternalPointFeature>;

/**
 *
 * @param id - the feature's ID
 * @param type - the feature's type
 * @param geom - the feature's coordinates, see {@link GeoJSONVTSourceCoords}
 * @param tags - the feature's properties
 * @returns the created feature
 */
export function createFeature<T extends GeometryFeature["type"]>(id: number | string | undefined, type: T, geom: GeoJSONVTSourceCoords, tags: GeoJSON.GeoJsonProperties, heights?: Float32Array): Extract<GeometryFeature, {type: T}> {
    const feature = {
        id: id == null ? null : id,
        type,
        geometry: geom,
        tags,
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
        worldOffset: 0
    } as Extract<GeometryFeature, {type: T}>;
    if (heights) feature.heights = heights;

    if (type === 'MultiPoint') {
        calcBBox(feature, geom, 0, geom.length);
        return feature;
    }

    // the outer ring of a polygon contains its holes
    const outerOnly = type === 'Polygon' || type === 'MultiPolygon';
    for (let i = 0; i < geom.length;) {
        const end = i + 2 + geom[i] * 3;
        if (!outerOnly || !isHole(geom[i + 1])) calcBBox(feature, geom, i + 2, end);
        i = end;
    }

    return feature;
}

/**
 * Whether a polygon ring is a hole, going by the size stored before it. A hole has a negative size, which is -0
 * when it has no area. An outer ring whose area is not a number has NaN, so the test is not `size >= 0`.
 */
export function isHole(size: number): boolean {
    return size < 0 || Object.is(size, -0);
}

/**
 * Where the height of a position is in `heights`, given where the position starts in the coordinates.
 * Positions are three values apart or more, so each one gets an index of its own.
 */
export function toHeightIndex(index: number): number {
    return Math.floor(index / 3);
}

/**
 * An array for the heights of `coords`, see {@link toHeightIndex}.
 */
export function createHeights(coords: GeoJSONVTSourceCoords): Float32Array {
    return new Float32Array(Math.ceil(coords.length / 3));
}

export function toPosition(x: number, y: number, height?: number): GeoJSONVTPosition {
    return height === undefined ? [x, y] : [x, y, height];
}

export function createPointFeature(id: number | string | undefined, x: number, y: number, tags: GeoJSON.GeoJsonProperties, height?: number): GeoJSONVTInternalPointFeature {
    const feature: GeoJSONVTInternalPointFeature = {
        id: id == null ? null : id,
        type: 'Point',
        x,
        y,
        tags
    };
    if (height !== undefined) feature.height = Math.fround(height);

    return feature;
}

export function getMinX(feature: GeoJSONVTInternalFeature): number {
    return feature.type === 'Point' ? feature.x : feature.minX;
}

export function getMinY(feature: GeoJSONVTInternalFeature): number {
    return feature.type === 'Point' ? feature.y : feature.minY;
}

export function getMaxX(feature: GeoJSONVTInternalFeature): number {
    return feature.type === 'Point' ? feature.x : feature.maxX;
}

export function getMaxY(feature: GeoJSONVTInternalFeature): number {
    return feature.type === 'Point' ? feature.y : feature.maxY;
}

function calcBBox(feature: GeometryFeature, geom: GeoJSONVTSourceCoords, start: number, end: number) {
    for (let i = start; i < end; i += 3) {
        feature.minX = Math.min(feature.minX, geom[i]);
        feature.minY = Math.min(feature.minY, geom[i + 1]);
        feature.maxX = Math.max(feature.maxX, geom[i]);
        feature.maxY = Math.max(feature.maxY, geom[i + 1]);
    }
}
