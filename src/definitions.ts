/**
 * The space positions are given in, see `coordinates` in {@link GeoJSONVTOptions}.
 * @experimental
 */
export type GeoJSONVTCoordinatesType = 'lngLat' | 'unitSquare';

export type GeoJSONVTOptions = {
    /**
     * Max zoom to preserve detail on
     * @default 14
     */
    maxZoom?: number;
    /**
     * Max zoom in the tile index
     * @default 5
     */
    indexMaxZoom?: number;
    /**
     * Max number of points per tile in the tile index
     * @default 100000
     */
    indexMaxPoints?: number;
    /**
     * Simplification tolerance (higher means simpler)
     * @default 3
     */
    tolerance?: number;
    /**
     * Tile extent
     * @default 4096
     */
    extent?: number;
    /**
     * Tile buffer on each side
     * @default 64
     */
    buffer?: number;
    /**
     * Whether to calculate line metrics
     * @default false
     */
    lineMetrics?: boolean;
    /**
     * Name of a feature property to be promoted to feature.id
     */
    promoteId?: string | null;
    /**
     * Whether to generate feature ids. Cannot be used with promoteId
     * @default false
     */
    generateId?: boolean;
    /**
     * Whether geojson can be updated (with caveat of a stored simplified copy)
     * @default false
     */
    updateable?: boolean;
    /**
     * Logging level (0, 1 or 2)
     * @default 0
     */
    debug?: number;
    /**
     * The space the positions are in. `'lngLat'` is longitude and latitude, which web mercator puts in the square from 0
     * to 1 that tile 0/0/0 covers, with latitudes beyond ~85.05 degrees clamped onto its top and bottom. `'unitSquare'`
     * is x and y in that square already, y growing downward, taken as they are, for data in another projection.
     * `getData` and the cluster methods return positions in the same space.
     * @experimental
     * @default 'lngLat'
     */
    coordinates?: GeoJSONVTCoordinatesType;
    /**
     * Whether the world wraps around the antimeridian. With `true`, features near the left or right edge are copied
     * across it, and the tiles at either edge include what lies past it. With `false`, the world is the square and ends
     * at its edges. Features are cut at the tile buffer around it, points outside it are left out of the clusters, and
     * `getTile` returns `null` outside it. `geoJSONToTile` doesn't wrap unless this is `true`.
     * @experimental
     * @default true
     */
    wrap?: boolean;
    /**
     * Whether to keep the height of each position, which is the third value of a GeoJSON position.
     * With `true`, every position `getTile` returns is `[x, y, height]`, and `getData` returns the heights too.
     * A position without a height gets 0, and a cluster gets the average height of its points. Where a line is cut
     * at the edge of a tile, the height is interpolated. Simplifying a line measures height along with x and y, so a
     * position is kept when leaving it out would move the line by more than `tolerance` in any direction, and a
     * line is kept when it is longer than `tolerance` with its climb counted. `lineMetrics` counts the climb too.
     * It takes heights as meters, and a meter of height to be as long as a meter on the ground at the equator,
     * whatever the latitude or the `coordinates`. Simplifying a polygon only looks at x and y. Heights are held
     * as 32-bit floats.
     * @default false
     */
    height?: boolean;
    /**
     * Enable Supercluster for point features. Each position of a MultiPoint feature is clustered as a point of its own.
     * Other geometry types are left out.
     * @default false
     */
    cluster?: boolean;
    /**
     * Options for the Supercluster point clustering algorithm. `coordinates`, `wrap` and `height` come from the options above.
     * @see {@link SuperclusterOptions}
     */
    clusterOptions?: Omit<SuperclusterOptions, 'coordinates' | 'wrap' | 'height'>;
};

export type GeoJSONToTileOptions = GeoJSONVTOptions & {
    /**
     * Whether to wrap features around the antimeridian, see `wrap` in {@link GeoJSONVTOptions}.
     * @default false
     */
    wrap?: boolean;
    /**
     * Whether to clip features to the tile boundary
     * @default false
     */
    clip?: boolean;
};

/**
 * The coordinates of a source feature in one flat array, with three values for a position: `x`, `y` and how much
 * the position matters when the line is simplified.
 *
 * A MultiPoint is only its positions. A line or polygon has two values before the positions of each ring: how many
 * positions the ring has, and its size. The size is the length of a line, which counts height when the line has
 * heights, and the area of a polygon ring. The ring is a hole of the ring before it when the size is negative,
 * see `isHole`.
 */
export type GeoJSONVTSourceCoords = Float64Array;

export type PartialGeoJSONVTFeature = {
    id?: number | string | undefined;
    tags: GeoJSON.GeoJsonProperties;
    minX?: number;
    minY?: number;
    maxX?: number;
    maxY?: number;
    /**
     * What to add to every x of `geometry`. The copy of a feature on the other side of the antimeridian shares the
     * coordinates of the feature and has the width of the world here, where the feature itself has 0.
     * The bounding box has it added already.
     */
    worldOffset: number;
    /**
     * With `height`, the height of each position of `geometry`, see `toHeightIndex`.
     */
    heights?: Float32Array;
}

/**
 * A single point keeps its position on the feature, without a geometry array or a bounding box.
 */
export type GeoJSONVTInternalPointFeature = {
    id?: number | string | undefined;
    type: 'Point';
    x: number;
    y: number;
    tags: GeoJSON.GeoJsonProperties;
    height?: number;
};

export type GeoJSONVTInternalMultiPointFeature = PartialGeoJSONVTFeature & {
    type: 'MultiPoint';
    geometry: GeoJSONVTSourceCoords;
};

export type GeoJSONVTInternalLineStringFeature = PartialGeoJSONVTFeature & {
    type: 'LineString';
    geometry: GeoJSONVTSourceCoords;
    /**
     * With `lineMetrics`, how far along the whole line this part of it starts.
     */
    start?: number;
    /**
     * With `lineMetrics`, how far along the whole line this part of it ends.
     */
    end?: number;
    /**
     * With `lineMetrics`, the length of the whole line, which counts height when the line has heights.
     */
    size?: number;
};

export type GeoJSONVTInternalMultiLineStringFeature = PartialGeoJSONVTFeature & {
    type: 'MultiLineString';
    geometry: GeoJSONVTSourceCoords;
};

export type GeoJSONVTInternalPolygonFeature = PartialGeoJSONVTFeature & {
    type: 'Polygon';
    geometry: GeoJSONVTSourceCoords;
};

export type GeoJSONVTInternalMultiPolygonFeature = PartialGeoJSONVTFeature & {
    type: 'MultiPolygon';
    geometry: GeoJSONVTSourceCoords;
};

export type GeoJSONVTInternalFeature =
    | GeoJSONVTInternalPointFeature
    | GeoJSONVTInternalMultiPointFeature
    | GeoJSONVTInternalLineStringFeature
    | GeoJSONVTInternalMultiLineStringFeature
    | GeoJSONVTInternalPolygonFeature
    | GeoJSONVTInternalMultiPolygonFeature;

/**
 * The geojson properies related to a cluster.
 */
export type ClusterProperties = {
    cluster: true;
    cluster_id: number;
    point_count: number;
    point_count_abbreviated: string | number;
    [key: string]: unknown;
};

/**
 * A geojson point with cluster properties, see {@link ClusterProperties}.
 */
export type ClusterFeature = GeoJSON.Feature<GeoJSON.Point, ClusterProperties>;

/**
 * A geojson point that is either a regular point or a cluster, which is a point with cluster properties.
 * See {@link ClusterFeature} for more information
 */
export type ClusterOrPointFeature = ClusterFeature | GeoJSON.Feature<GeoJSON.Point>;

/**
 * The coordinates of a tile feature as flat `x, y` values in the extent of the tile.
 */
export type GeoJSONVTTileCoords = Int16Array | Int32Array | Float64Array;

/**
 * A single point keeps its coordinates on the feature.
 */
export type GeoJSONVTInternalTileFeaturePoint = {
    id? : number | string | undefined;
    type: 4;
    tags: GeoJSON.GeoJsonProperties | null;
    x: number;
    y: number;
    height?: number;
}

export type GeoJSONVTInternalTileFeatureMultiPoint = {
    id? : number | string | undefined;
    type: 1;
    tags: GeoJSON.GeoJsonProperties | null;
    geometry: GeoJSONVTTileCoords;
    heights?: Float32Array;
}

export type GeoJSONVTInternalTileFeatureNonPoint = {
    id? : number | string | undefined;
    type: 2 | 3;
    tags: GeoJSON.GeoJsonProperties | null;
    geometry: GeoJSONVTTileCoords[];
    heights?: Float32Array[];
}
export type GeoJSONVTInternalTileFeature = GeoJSONVTInternalTileFeaturePoint | GeoJSONVTInternalTileFeatureMultiPoint | GeoJSONVTInternalTileFeatureNonPoint;

export type GeoJSONVTInternalTile = {
    features: GeoJSONVTInternalTileFeature[];
    source: GeoJSONVTInternalFeature[] | null;
    x: number;
    y: number;
    z: number;
    minX?: number;
    minY?: number;
    maxX?: number;
    maxY?: number;
    numPoints?: number;
    numSimplified?: number;
    numFeatures?: number;
}

/**
 * A position in a tile, which has its height after x and y when the `height` option is on.
 */
export type GeoJSONVTPosition = [number, number] | [number, number, number];

/**
 * The positions that tiles made with the options `O` have. They have a height when `height` is `true`
 * where the options are written out. Options whose `height` is only known to be a boolean give `[x, y]`.
 */
export type GeoJSONVTPositionOf<TOptions> = TOptions extends {height: true} ? [number, number, number] : [number, number];

export type GeoJSONVTFeaturePoint<P extends GeoJSONVTPosition = [number, number]> = {
    id? : number | string | undefined;
    type: 1;
    tags: GeoJSON.GeoJsonProperties | null;
    geometry: P[]
}

export type GeoJSONVTFeatureNonPoint<P extends GeoJSONVTPosition = [number, number]> = {
    id? : number | string | undefined;
    type: 2 | 3;
    tags: GeoJSON.GeoJsonProperties | null;
    geometry: P[][]
}

export type GeoJSONVTFeature<P extends GeoJSONVTPosition = [number, number]> = GeoJSONVTFeaturePoint<P> | GeoJSONVTFeatureNonPoint<P>;

/**
 * A tile as `getTile` and `geoJSONToTile` return it.
 */
export type GeoJSONVTTile<P extends GeoJSONVTPosition = [number, number]> = {
    /**
     * The features of the tile, with geometries in tile coordinates.
     */
    features: GeoJSONVTFeature<P>[];
}

export interface GeoJSONVTTileIndex<P extends GeoJSONVTPosition = [number, number]> {
    /** @internal */
    initialize(features: GeoJSONVTInternalFeature[]): void;
    /** @internal */
    updateIndex(source: GeoJSONVTInternalFeature[], affected: GeoJSONVTInternalFeature[], options: GeoJSONVTOptions): void;
    getClusterExpansionZoom(clusterId: number): number | null;
    getChildren(clusterId: number): ClusterOrPointFeature[] | null;
    getLeaves(clusterId: number, limit?: number, offset?: number): GeoJSON.Feature<GeoJSON.Point>[] | null
    getTile(z: number, x: number, y: number): GeoJSONVTTile<P> | null
}

export type SuperclusterOptions = {
    /**
     * Min zoom to generate clusters on. A value above 30 is limited to 30.
     * @default 0
     */
    minZoom?: number;
    /**
     * Max zoom level to cluster the points on. A value above 30 is limited to 30.
     * @default 16
     */
    maxZoom?: number;
    /**
     * Minimum points to form a cluster
     * @default 2
     */
    minPoints?: number;
    /**
     * Cluster radius in pixels
     * @default 40
     */
    radius?: number;
    /**
     * Tile extent (radius is calculated relative to it)
     * @default 512
     */
    extent?: number;
    /**
     * Size of the KD-tree leaf node, affects performance
     * @default 64
     */
    nodeSize?: number;
    /**
     * Whether to log timing info
     * @default false
     */
    log?: boolean;
    /**
     * Whether to generate numeric ids for input features (in vector tiles). Each position of a MultiPoint feature
     * gets an id of its own.
     * @default false
     */
    generateId?: boolean;
    /**
     * A reduce function for calculating custom cluster properties
     * @default null
     */
    reduce?: ((accumulated: Record<string, unknown>, props: Record<string, unknown>) => void) | null;
    /**
     * Properties to use for individual points when running the reducer
     * @default props => props
     */
    map?: (props: GeoJSON.GeoJsonProperties) => Record<string, unknown>;
    /**
     * The space the points are in, see `coordinates` in {@link GeoJSONVTOptions}. The bounding box of `getClusters` is
     * in the same space.
     * @experimental
     * @default 'lngLat'
     */
    coordinates?: GeoJSONVTCoordinatesType;
    /**
     * Whether the world wraps around the antimeridian, see `wrap` in {@link GeoJSONVTOptions}. With `false`, points
     * outside the square are left out of the clusters, the tiles at an edge get no points from the opposite one, and
     * `getTile` returns `null` outside the square.
     * @experimental
     * @default true
     */
    wrap?: boolean;
    /**
     * Whether to keep the height of each point, see `height` in {@link GeoJSONVTOptions}. With `true`, every
     * position `getTile` returns is `[x, y, height]`, and a cluster gets the average height of its points.
     * @default false
     */
    height?: boolean;
};