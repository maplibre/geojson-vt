import Point from '@mapbox/point-geometry';
import type {GeoJSONVTFeature, GeoJSONVTPosition, GeoJSONVTTile} from './definitions';

export type VectorTileViewOptions = {
    /**
     * The vector tile specification version the layers report.
     * @defaultValue 2
     */
    version?: number;
    /**
     * The extent the tiles were made with, which is the `extent` option of the index.
     * @defaultValue 4096
     */
    extent?: number;
};

/**
 * A feature of a tile, read the way `@mapbox/vector-tile` reads a feature of a decoded vector tile.
 */
export class VectorTileFeatureView {
    type: 1 | 2 | 3;
    properties: NonNullable<GeoJSON.GeoJsonProperties>;
    /**
     * The id of the feature. A string id is read as a base 10 integer, and a feature whose id is not a number has none,
     * since a vector tile can only hold integer ids.
     */
    id: number | undefined;
    extent: number;
    private readonly feature: GeoJSONVTFeature<GeoJSONVTPosition>;

    constructor(feature: GeoJSONVTFeature<GeoJSONVTPosition>, extent: number) {
        this.feature = feature;
        this.type = feature.type;
        this.properties = feature.tags ?? {};
        this.extent = extent;
        const id = typeof feature.id === 'string' ? parseInt(feature.id, 10) : feature.id;
        this.id = Number.isNaN(id) ? undefined : id;
    }

    /**
     * Returns the positions of the feature in tile coordinates, ring by ring. The positions of a point feature form a
     * single ring.
     */
    loadGeometry(): Point[][] {
        return this.rings().map(ring => ring.map(position => new Point(position[0], position[1])));
    }

    /**
     * Returns the height of each position of `loadGeometry()`, ring by ring, or `undefined` when the index was not built
     * with the `height` option. An index built with it gives every position a height, so the first one tells.
     */
    loadHeights(): number[][] | undefined {
        const rings = this.rings();
        if (rings[0]?.[0]?.length !== 3) return undefined;
        return (rings as [number, number, number][][]).map(ring => ring.map(position => position[2]));
    }

    private rings(): GeoJSONVTPosition[][] {
        return this.feature.type === 1 ? [this.feature.geometry] : this.feature.geometry;
    }
}

/**
 * A layer of a tile, read the way `@mapbox/vector-tile` reads a layer of a decoded vector tile.
 */
export class VectorTileLayerView {
    name: string;
    version: number;
    extent: number;
    length: number;
    private readonly features: GeoJSONVTFeature<GeoJSONVTPosition>[];

    constructor(name: string, tile: GeoJSONVTTile<GeoJSONVTPosition>, version: number, extent: number) {
        this.name = name;
        this.version = version;
        this.extent = extent;
        this.features = tile.features;
        this.length = tile.features.length;
    }

    /**
     * Returns the feature at index `i`, and throws when the layer has no feature there.
     */
    feature(i: number): VectorTileFeatureView {
        const feature = this.features[i];
        if (!feature) throw new Error('feature index out of bounds');
        return new VectorTileFeatureView(feature, this.extent);
    }
}

/**
 * Tiles from `getTile` or `geoJSONToTile`, read the way `@mapbox/vector-tile` reads a decoded vector tile.
 */
export class VectorTileView {
    layers: Record<string, VectorTileLayerView> = {};

    constructor(layers: Record<string, GeoJSONVTTile<GeoJSONVTPosition>>, options: VectorTileViewOptions = {}) {
        const {version = 2, extent = 4096} = options;
        for (const [name, tile] of Object.entries(layers)) {
            this.layers[name] = new VectorTileLayerView(name, tile, version, extent);
        }
    }
}

/**
 * Returns a view of tiles, each named by its key in `layers`, that reads like a decoded vector tile. Anything that reads
 * `@mapbox/vector-tile` tiles can read the view, and vt-pbf's `fromVectorTileJs` encodes it to the vector tile format.
 * The view also gives the heights the index keeps with the `height` option, through `loadHeights`.
 *
 * @example
 * ```ts
 * const vectorTile = toVectorTile({roads: index.getTile(z, x, y)}, {extent: 4096});
 * vectorTile.layers.roads.feature(0).loadGeometry();
 * ```
 */
export function toVectorTile(layers: Record<string, GeoJSONVTTile<GeoJSONVTPosition>>, options?: VectorTileViewOptions): VectorTileView {
    return new VectorTileView(layers, options);
}
