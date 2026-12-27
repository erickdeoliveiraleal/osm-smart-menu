export const siteCategories = ["edit", "general", "thematic", "imagery", "history", "quality", "tools"] as const;
export type SiteCategory = typeof siteCategories[number];

export type DefaultSiteConfiguration = {
  link: string;
  category: SiteCategory;
  domainRegexp?: RegExp,
  paramOpts: ParamOpt[];
  extractors?: Extractors;
  disabledByDefault?: boolean;
  httpOnly?: boolean;
  // it's only necessary to specify `maxZoom` if the website
  // doesn't handle gracefully a `zoom` parameter above their range
  maxZoom?: number;
  // how much should be added to make this link's zoom level equivalent to OpenStreetMap's zoom level ?
  zoomAdjustment?: number;
  // query parameters that can't be fixed in `paramOpts` because they're computed when the link is built (e.g. dates relative to today)
  getDynamicQueryParameters?: (now: Date) => Record<string, string>;
  // builds the path when none of `paramOpts` can be used, for URLs that need computed values (e.g. a bounding box)
  buildPath?: (attributes: Partial<Record<OsmAttribute, string>>) => string | undefined;
  // the link is a command to a program on the user's computer (JOSM remote control), sent without opening a tab
  remoteControl?: boolean;
  // a website where positions are read but that isn't offered as a link (e.g. Wikipedia)
  sourceOnly?: boolean;
}

export type ParamOpt = {
  ordered: string;
  unordered?: Partial<Record<OsmAttribute, string>>;
}

export type Extractors = {
  getPermalink?: (document: Document) => string | undefined;
  getAttributesFromPage?: (window: Window) => Partial<Record<OsmAttribute, string>>;
};

export type OsmAttribute =
  | "nodeId" | "wayId" | "relationId"
  | "userName" | "changesetId" | "key" | "value"
  | "zoom" | "lat" | "lon" | "tracesId"
  | "viewWidth" | "viewHeight" // size of the browser tab, in pixels; not read from the page
  | "left" | "right" | "top" | "bottom" // visible area, computed for custom links from the position, zoom and tab size
  ;

const urlPattern1: ParamOpt = { ordered: "/", unordered: { zoom: "zoom", lat: "lat", lon: "lon" } };

export const Sites: Record<string, DefaultSiteConfiguration> = {
  openstreetmap: {
    link: "www.openstreetmap.org",
    category: "general",
    //icon: "www.openstreetmap.org/favicon.ico", // TODO: I will need to pre-download this because otherwise I need additional security permissions in the CSP
    paramOpts: [ // TODO: should I add {domain} at the start? it may be useful for sites that add something in a subdomain
      { ordered: "/node/{nodeId}#map={zoom}/{lat}/{lon}" },
      { ordered: "/node/{nodeId}" },
      { ordered: "/way/{wayId}#map={zoom}/{lat}/{lon}" },
      { ordered: "/way/{wayId}" },
      { ordered: "/relation/{relationId}#map={zoom}/{lat}/{lon}" }, //TODO: should I create a space to allow the existence of other parameters? For example to recognize http://www.openstreetmap.org/way/263290462?locale=pt#map=17/-26.30144/-48.84531
      { ordered: "/relation/{relationId}" },
      { ordered: "/changeset/{changesetId}#map={zoom}/{lat}/{lon}" },
      { ordered: "/changeset/{changesetId}" },
      { ordered: "/user/{userName}/traces/{tracesId}" },
      { ordered: "/user/someone/traces/{tracesId}" }, //when there is no {userName} data, but there is {tracesId}, because the userName doesn't really matter here when going to this page
      { ordered: "/user/{userName}" },
      // with a marker on the position, like the "Share" panel of osm.org (#31)
      { ordered: "/?mlat={lat}&mlon={lon}#map={zoom}/{lat}/{lon}" },
      { ordered: "/#map={zoom}/{lat}/{lon}" }, // input-only
      { ordered: "/", unordered: { lat: "mlat", lon: "mlon" } }
    ],
    extractors: {
      getAttributesFromPage: (window: Window): Partial<Record<OsmAttribute, string>> => {
        // e.g. https://www.openstreetmap.org/edit?editor=id#map=18/-7.57646/110.94519 or http://www.openstreetmap.org/way/263290462?locale=pt#map=17/-26.30144/-48.84531
        const matches = window.location.hash.match(/#map=([0-9.]+)\/([0-9.-]+)\/([0-9.-]+)/);
        if (matches) {
          const [, zoom, lat, lon ] = matches;
          if (zoom && lat && lon) {
            return { zoom, lat, lon };
          }
        }
        return {};
      }
    }
  },

  rapideditor: {
    link: "rapideditor.org",
    category: "edit",
    paramOpts: [
      { ordered: "/edit#map={zoom}/{lat}/{lon}" },   // set params
      { ordered: "/edit#id=n{nodeId}" },             // set params
      { ordered: "/edit#id=w{wayId}" },              // set params
      { ordered: "/edit#id=r{relationId}" },         // set params
      { ordered: "map={zoom}/{lat}/{lon}" },         // gather params
      { ordered: "id=n{nodeId}" },                   // gather params
      { ordered: "id=w{wayId}" },                    // gather params
      { ordered: "id=r{relationId}" }                // gather params
    ],
  },

  ideditor: {
    link: "www.openstreetmap.org/edit",
    category: "edit",
    paramOpts: [
      { ordered: "?editor=id#map={zoom}/{lat}/{lon}" },
      { ordered: "?editor=id&way={wayId}" },
      { ordered: "way={wayId}" },
      { ordered: "?editor=id&node={nodeId}" },
      { ordered: "node={nodeId}" },
      { ordered: "?editor=id&relation={relationId}" },
      { ordered: "relation={relationId}" },
      { ordered: "?editor=id&changeset={changesetId}" },
      { ordered: "changeset={changesetId}" },
      ],
  },

  opencyclemap: {
    link: "www.opencyclemap.org",
    category: "thematic",
    paramOpts: [urlPattern1],
    maxZoom: 18,
    extractors: {
      getPermalink: getPermalinkBySelector("a#permalink")
    },
  },

  cyclosm: {
    link: "www.cyclosm.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}/cyclosm" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  hotmap: {
    link: "map.hotosm.org",
    category: "thematic",
    httpOnly: true,
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  openseamap: {
    link: "map.openseamap.org",
    category: "thematic",
    paramOpts: [urlPattern1],
    maxZoom: 18,
    extractors: {
      getPermalink: openLayers_getPermalink()
    },
  },

  opensnowmap: {
    link: "www.opensnowmap.org",
    category: "thematic",
    paramOpts: [urlPattern1],
    maxZoom: 18,
    extractors: {
      getPermalink: getPermalinkBySelector("a#permalink")
    },
  },

  sentinelhub: { // Sentinel Hub's EO Browser became the Copernicus Browser; id kept to preserve user settings
    link: "browser.dataspace.copernicus.eu",
    category: "imagery",
    domainRegexp: /(^|\.)dataspace\.copernicus\.eu$/, // also matches the older dataspace.copernicus.eu/browser/
    paramOpts: [
      { ordered: "/", unordered: { "lat": "lat", "lon": "lng", "zoom": "zoom" }},
    ],
    // without a time range only the base map is shown; the site accepts at most 180 days
    getDynamicQueryParameters: (now: Date) => ({
      datasetId: "S2_L2A_CDAS",
      layerId: "1_TRUE_COLOR",
      dateMode: "MOSAIC",
      mosaickingOrder: "leastCC",
      fromTime: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) + "T00:00:00.000Z",
      toTime: now.toISOString().slice(0, 10) + "T23:59:59.999Z",
    }),
  },

  mapcompare: {
    link: "mc.bbbike.org",
    category: "tools",
    paramOpts: [
      { ordered: "/mc/", unordered: urlPattern1.unordered },
    ],
    extractors: {
      getPermalink: getPermalinkBySelector('[id*=permalink i] a'),
    },
  },

  openstreetbrowser: {
    link: "openstreetbrowser.org",
    category: "thematic",
    maxZoom: 20,
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  osmcha: {
    link: 'osmcha.org',
    category: "history",
    paramOpts: [
      { ordered: "/changesets/{changesetId}" },
      { ordered: "/?filters=%7B%22users%22:[%7B%22label%22:%22{userName}%22,%22value%22:%22{userName}%22%7D]%7D" },
    ],
  },

  pewuosmhistory: {
    link: 'pewu.github.io',
    category: "history",
    paramOpts: [
      { ordered: '/osm-history/#/node/{nodeId}' },
      { ordered: '/osm-history/#/way/{wayId}' },
      { ordered: '/osm-history/#/relation/{relationId}' },
    ]
  },

  osmchangesetmap: {
    link: 'osmlab.github.io/changeset-map',
    category: "history",
    paramOpts: [
      { ordered: '/#{changesetId}' },
    ],
  },

  osmdeephistory: {
    link: "osmlab.github.io/osm-deep-history",
    category: "history",
    paramOpts: [
      { ordered: "/#/node/{nodeId}" },
      { ordered: "/#/way/{wayId}" },
      { ordered: "/#/relation/{relationId}" }
    ]
  },

  deepdiff: {
    link: "osm.mapki.com",
    category: "history",
    httpOnly: true,
    paramOpts: [
      { ordered: "/history/node.php", unordered: { nodeId: "id" } },
      { ordered: "/history/way.php", unordered: { wayId: "id" } },
      { ordered: "/history/relation.php", unordered: { relationId: "id" } }
    ]
  },

  osmhistoryviewer: {
    link: "osmhv.openstreetmap.de",
    category: "history",
    paramOpts: [
      { ordered: "/changeset.jsp", unordered: { changesetId: "id" } },
      { ordered: "/blame.jsp", unordered: { relationId: "id" } }
    ],
    extractors: {
      //TODO: getValues - we can get userName if it's a changeset analysis and maybe map coordinates on both cases
    },
  },

  overpassturbo: { // the site doesn't keep the position in its URL, so it's a link target only
    link: "overpass-turbo.eu",
    category: "tools",
    paramOpts: [
      { ordered: "/?C={lat};{lon};{zoom}" },
    ],
  },

  osm411: { // directory of OpenStreetMap projects; its zoom is passed unchanged to osm.org links
    link: "osm411.org",
    category: "tools",
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  geohack: {
    link: "geohack.toolforge.org",
    category: "tools",
    paramOpts: [
      { ordered: "/geohack.php?params={lat};{lon}" },
    ],
  },

  wikimap: { // nearby Wikimedia Commons photos
    link: "wikimap.toolforge.org",
    category: "imagery",
    paramOpts: [
      { ordered: "/?wp=false&cluster=false&zoom={zoom}&lat={lat}&lon={lon}" },
      { ordered: "/", unordered: { zoom: "zoom", lat: "lat", lon: "lon" } }, // input-only
    ],
  },

  wikimedia: { // reads coordinates from Wikipedia articles, Wikidata items and geotagged Wikimedia Commons files
    link: "www.wikipedia.org",
    domainRegexp: /(^|\.)(wikipedia|wikidata|wikivoyage|commons\.wikimedia)\.org$/,
    category: "tools",
    sourceOnly: true,
    paramOpts: [],
    extractors: {
      getAttributesFromPage: (window: Window) => wikimediaCoordinates(window.document) ?? {},
    },
  },

  overpassapi: {
    link: "overpass-api.de/achavi",
    category: "history",
    paramOpts: [
      { ordered: "/", unordered: { changesetId: "changeset", zoom: "zoom", lat: "lat", lon: "lon" } },
      { ordered: "/", unordered: { changesetId: "changeset" } }
    ],
    extractors: {
      getPermalink: openLayers_getPermalink(),
      //TODO: getValues - we can get userName if it's a changeset analysis and maybe map coordinates on both cases
    },
  },

  howdidyoucontribute: {
    link: "hdyc.neis-one.org",
    category: "history",
    paramOpts: [
      { ordered: "/?{userName}" }
    ],
    extractors: {
      getPermalink: getPermalinkBySelector('a[href*="//hdyc.neis-one.org/?"]'),
    },
  },

  whodidit: {
    link: "simon04.dev.openstreetmap.org",
    category: "history",
    paramOpts: [
      { ordered: "/whodidit/", unordered: { zoom: "zoom", lat: "lat", lon: "lon" } },
    ],
  },

  osmchangeviz: {
    link: "resultmaps.neis-one.org",
    category: "history",
    paramOpts: [
      { ordered: "/osm-change-viz?c={changesetId}" },
      { ordered: "/osm-change-viz.php?c={changesetId}" },
    ]
  },

  openptmap: {
    link: "www.openptmap.org",
    category: "thematic",
    httpOnly: true,
    paramOpts: [urlPattern1],
    maxZoom: 17,
    extractors: {
      getPermalink: openLayers_getPermalink()
    },
  },

  opnvkarte: {
    link: "xn--pnvkarte-m4a.de",
    category: "thematic",
    paramOpts: [
      { ordered: "/#{lon};{lat};{zoom}" },
      urlPattern1,
    ],
    extractors: {
      getPermalink: getPermalinkBySelector("a#editLink"),
    },
  },

  stamen: { // Note: no permalink, so if an user enters into the site by a link without parameters and doesn't move around at least once, then we don't have access to current coordinates
    link: "maps.stamen.com",
    category: "thematic",
    httpOnly: true,
    paramOpts: [
      { ordered: "/#toner/{zoom}/{lat}/{lon}" }, // Did not find a generic URL (without choosing theme). This theme was chosen because it seems to have the highest zoom capacity
      { ordered: "/#terrain/{zoom}/{lat}/{lon}" },
      { ordered: "/#watercolor/{zoom}/{lat}/{lon}" },
      { ordered: "/{zoom}/{lat}/{lon}" }, // input-only
    ]
  },

  f4map: {
    link: "demo.f4map.com",
    category: "thematic",
    paramOpts: [
      { ordered: "/#lat={lat}&lon={lon}&zoom={zoom}" } //there are other attributes that can be added if another website with 3D rendering shows up: &camera.theta=57.319&camera.phi=-2.005
    ]
  },

  osmbuildings: {
    link: "osmbuildings.org",
    category: "thematic",
    paramOpts: [
      urlPattern1, //TODO: &tilt=45&rotation=168
    ],
    disabledByDefault: true, // zoom starts only at level 15
  },

  openlevelup: {
    link: "openlevelup.net",
    category: "thematic",
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "/old/", unordered: { "zoom": "z", "lat": "lat", "lon": "lon" } },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  indoorequal: {
    link: "indoorequal.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  umap: {
    link: "umap.openstreetmap.fr",
    category: "tools",
    paramOpts: [
      { ordered: "/map/new/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
    extractors: {
      getAttributesFromPage: (window: Window) => {
        const url = new URL(window.document.location.href);
        if (url){
          const matchArray = url.hash.match(/#([0-9.]+)\/([0-9.-]+)\/([0-9.-]+)/);
          if (matchArray) {
            const [, zoom, lat, lon] = matchArray;
            if (typeof zoom === "string" && typeof lat === "string" && typeof lon === "string") {
              return { zoom, lat, lon };
            }
          }
        }
        return {};
      },
    },
  },

  openstreetcam: {
    link: 'kartaview.org',
    category: "imagery",
    paramOpts: [
      { ordered: '/map/@{lat},{lon},{zoom}z' },
      { ordered: '@{lat},{lon},{zoom}z' }, // input-only
    ],
    zoomAdjustment: +1,
  },

  googlestreetview: { // opens the nearest panorama
    link: "www.google.com",
    category: "imagery",
    paramOpts: [
      { ordered: "/maps/@?api=1&map_action=pano&viewpoint={lat},{lon}" },
    ],
  },

  mapillary: {
    link: "www.mapillary.com",
    category: "imagery",
    paramOpts: [
      { ordered: "/app", unordered: { zoom: "z", lat: "lat", lon: "lng" } }
    ],
    zoomAdjustment: +1,
  },

  panoramax: {
    link: "api.panoramax.xyz",
    category: "imagery",
    paramOpts: [
      { ordered: "/#focus=map&map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  esriwayback: {
    link: "livingatlas.arcgis.com",
    category: "imagery",
    paramOpts: [
      { ordered: "/wayback/#mapCenter={lon},{lat},{zoom}" },
      { ordered: "mapCenter={lon}%2C{lat}%2C{zoom}" }, // input-only
    ],
  },

  nasaworldview: { // daily satellite images (MODIS, VIIRS…); the address has the visible area: ?v=west,south,east,north
    link: "worldview.earthdata.nasa.gov",
    category: "imagery",
    paramOpts: [],
    buildPath: ({ lat, lon, zoom, viewWidth, viewHeight }) => {
      if (!lat || !lon || !zoom) return undefined;
      const { left, bottom, right, top } = viewBounds(Number(lat), Number(lon), Number(zoom), viewWidth, viewHeight);
      return `/?v=${[left, bottom, right, top].map((n) => n.toFixed(6)).join(",")}`;
    },
    // today's images are only complete late in the day, so it opens on yesterday's
    getDynamicQueryParameters: (now: Date) => ({
      t: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    }),
    extractors: {
      getAttributesFromPage: (window: Window) =>
        positionFromBounds(new URL(window.location.href).searchParams.get("v"), window.innerWidth) ?? {},
    },
  },

  soaratlas: { // maps and satellite images uploaded by its users, over an OpenStreetMap base map (Leaflet)
    link: "soaratlas.com",
    category: "imagery",
    paramOpts: [
      { ordered: "/maps?pos={lat}%2C{lon}%2C{zoom}" },
      { ordered: "pos={lat}%2C{lon}%2C{zoom}" }, // input-only
      { ordered: "pos={lat},{lon},{zoom}" }, // input-only
    ],
  },

  opentopomap: {
    link: "www.opentopomap.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}" },
      { ordered: "/#marker={zoom}/{lat}/{lon}" },
      { ordered: "{zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  historicmap: { // MapLibre map; it picks the browser's language and doesn't keep the position in the address bar
    link: "gk.historic.place",
    category: "thematic",
    paramOpts: [
      { ordered: "/", unordered: { lon: "lon", lat: "lat", zoom: "z" } },
    ],
    zoomAdjustment: +1,
  },

  openrailwaymap: {
    link: "www.openrailwaymap.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/", unordered: { lat: "lat", lon: "lon", zoom: "zoom" } },
    ],
  },

  openinframap: {
    link: 'openinframap.org',
    category: "thematic",
    paramOpts: [
      { ordered: '/#{zoom}/{lat}/{lon}' },
      { ordered: '#{zoom}/{lat}/{lon}' }, // input-only
    ],
    zoomAdjustment: +1,
  },

  americana: {
    link: 'americanamap.org',
    category: "thematic",
    paramOpts: [
      { ordered: '/#map={zoom}/{lat}/{lon}' },
      { ordered: 'map={zoom}/{lat}/{lon}' }, // input-only
    ],
    zoomAdjustment: +1,
  },

  openskimap: {
    link: "openskimap.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  opentrailmap: { // trails in the United States
    link: "opentrailmap.us",
    category: "thematic",
    paramOpts: [
      { ordered: "/#map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  openwhatevermap: {
    link: "openwhatevermap.xyz",
    category: "general",
    disabledByDefault: true, // a mosaic of map styles, more a curiosity than a tool
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
  },

  overture: {
    link: "explore.overturemaps.org",
    category: "quality",
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  osmdiffs: { // places from AllThePlaces missing or out of date in OSM; the position is in the path, also after a view such as /spiders/…
    link: "osmdiffs.brawer.ch",
    category: "quality",
    paramOpts: [
      { ordered: "/{zoom}/{lat}/{lon}" },
    ],
    zoomAdjustment: +1,
  },

  spyglass: { // inspects OSM data (tags, geometry, history) from a live database
    link: "spyglass.jochentopf.com",
    category: "quality",
    paramOpts: [
      { ordered: "/#p={zoom}/{lat}/{lon}" },
      { ordered: "p={zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  osmapp: {
    link: "osmapp.org",
    category: "general",
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  cartesapp: {
    link: "cartes.app",
    category: "general",
    paramOpts: [
      { ordered: "/#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ],
    zoomAdjustment: +1,
  },

  cartesgouvfr: { // successor of the French Geoportail; it removes the parameters from the URL after loading
    link: "cartes.gouv.fr",
    category: "general",
    paramOpts: [
      { ordered: "/explorer-les-cartes/?c={lon},{lat}&z={zoom}" },
      { ordered: "c={lon}%2C{lat}&z={zoom}" }, // input-only
    ],
  },

  adressefr: { // French national address database (Base Adresse Nationale)
    link: "adresse.data.gouv.fr",
    category: "thematic",
    paramOpts: [
      { ordered: "/carte-base-adresse-nationale#{lat}_{lon}_{zoom}" },
      { ordered: "#{lat}_{lon}_{zoom}" }, // input-only, e.g. after ?id= when an address is selected
    ],
    zoomAdjustment: +1,
  },

  openrouteservice: {
    link: "maps.openrouteservice.org",
    category: "general",
    paramOpts: [
      { ordered: "/#/place/@{lon},{lat},{zoom}" },
    ],
  },

  bingmaps: {
    link: "www.bing.com",
    category: "general",
    paramOpts: [
      { ordered: "/maps?cp={lat}~{lon}&lvl={zoom}" },
      { ordered: "cp={lat}~{lon}&lvl={zoom}" }, // input-only
    ],
    extractors: {
      getAttributesFromPage: (window: Window) => {
        // Known bug:
        // If the user enters into bing.com/maps (i.e. without parameters) and doesn't move the
        //    map around at least once, this script won't be able to extract any information.
        if (window.history && window.history.state && window.history.state) {
          // wrappedJSObject is a security feature from Firefox
          const whs = window.history.state.wrappedJSObject || window.history.state;
          if (whs && whs.state && whs.state.MapModeStateHistory) {
            const m = whs.state.MapModeStateHistory;
            if (m.level && typeof m.level === "number" && m.centerPoint && m.centerPoint.latitude && m.centerPoint.longitude
              && typeof m.centerPoint.latitude === "number" && typeof m.centerPoint.longitude === "number") {
              return {
                lat: m.centerPoint.latitude.toString(),
                lon: m.centerPoint.longitude.toString(),
                zoom: m.level.toString(),
              };
            }
          }
        }
        return {};
      }
    },
  },

  googlemaps: {
    link: "www.google.com", //redirected from maps.google.com
    category: "general",
    domainRegexp: /^(?!earth\.).*\.google\.(com?|cat|xxx|(com?\.)?[a-z]{2})$/, // Google Earth is a separate entry
    paramOpts: [
      { ordered: "/maps/@{lat},{lon},{zoom}z" },
      { ordered: "@{lat},{lon},{zoom}z" }, // input-only
      { ordered: "/maps/search/{lat},{lon}" },
      { ordered: "@{lat},{lon}," }, // input-only; recognize pattern @-8.5275,119.7458151,642m (zoom comes from the extractor below)
    ],
    extractors: {
      // the satellite view puts the visible height in meters in the URL instead of a zoom level
      getAttributesFromPage: (window: Window) => {
        const match = window.location.href.match(/@(-?[0-9.]+),(-?[0-9.]+),([0-9.]+)m(?![a-z])/);
        if (!match) return {};
        const zoom = zoomFromGoogleMeters(Number(match[3]), Number(match[1]), window.innerHeight);
        return zoom === undefined ? {} : { zoom: zoom.toString() };
      },
    },
  },

  googleearth: { // the address has a camera distance instead of a zoom: @lat,lon,{altitude}a,{distance}d,{field of view}y,…
    link: "earth.google.com",
    category: "imagery",
    paramOpts: [],
    // the ground altitude isn't known here, so the distance is counted from sea level: a bit closer on high ground
    buildPath: ({ lat, lon, zoom, viewHeight }) => {
      if (!lat || !lon || !zoom) return undefined;
      const distance = googleEarthDistance(Number(zoom), Number(lat), Number(viewHeight ?? 800));
      return `/web/@${lat},${lon},0a,${Math.round(distance)}d,${googleEarthFieldOfView}y,0h,0t,0r`;
    },
    extractors: {
      getAttributesFromPage: (window: Window) => {
        const match = window.location.href.match(/@(-?[0-9.]+),(-?[0-9.]+),-?[0-9.]+a,([0-9.]+)d,([0-9.]+)y/);
        if (!match) return {};
        const [, lat, lon, distance, fieldOfView] = match;
        const zoom = zoomFromGoogleEarthDistance(Number(distance), Number(fieldOfView), Number(lat), window.innerHeight);
        return zoom === undefined ? { lat, lon } : { lat, lon, zoom: zoom.toString() };
      },
    },
  },

  waze: {
    link: "www.waze.com",
    category: "general",
    paramOpts: [
      { ordered: "/livemap/directions?latlng={lat}%2C{lon}" },
      { ordered: "/en/livemap/directions?latlng={lat}%2C{lon}" },
      { ordered: "latlng={lat}%2C{lon}" }, // input-only
      { ordered: "/editor", unordered: { lat: "lat", lon: "lon", zoom: "zoomLevel" } }, // links with the old `zoom` parameter still open, but the permalink has `zoomLevel`
    ],
    extractors: {
      getPermalink: getPermalinkBySelector("a.permalink"), // works in "editor" page i.e. https://www.waze.com/pt-BR/editor/?env=row&lon=-38.33493&lat=-7.02358&s=4703440141899930740588412&zoomLevel=17&marker=true
      getAttributesFromPage: (window: Window): Partial<Record<OsmAttribute, string>> => {
        const latLngElement = window.document.querySelector('.wm-attribution-control__latlng');
        if (latLngElement) {
          // works in "livemap" page i.e. https://www.waze.com/livemap/directions?latlng=52.514%2C13.429
          const latLngText = latLngElement.textContent;
          if (latLngText) {
            const [lat, lon] = latLngText.split(" | ");
            if (lat && lon) return {
              lat,
              lon,
              zoom: '15', // zoom level when reloading page (approximately)
            };
          }
        };
        return {};
      },
    },
  },

  stravaglobal: {
    link: "www.strava.com",
    category: "thematic",
    paramOpts: [
      { ordered: "/heatmap#{zoom}/{lon}/{lat}/hot/all" },
      { ordered: "#{zoom}/{lon}/{lat}" }, // input-only
    ],
    disabledByDefault: true,
  },

  josm: {
    link: "127.0.0.1:8111",
    category: "edit",
    httpOnly: true,
    remoteControl: true,
    paramOpts: [ // downloads only the element, not the whole visible area
      { ordered: "/load_object?objects=n{nodeId}" },
      { ordered: "/load_object?objects=w{wayId}" },
      { ordered: "/load_object?objects=r{relationId}" },
    ],
    buildPath: ({ lat, lon, zoom, viewWidth, viewHeight }) => {
      if (!lat || !lon) return undefined;
      // downloads the visible area, but not more than 400 m to each side of the position: the OSM API refuses
      // areas with more than 50,000 nodes, which central São Paulo reaches at about 750 m
      const nearby = boxAround(Number(lat), Number(lon), 400);
      const area = zoom ? intersection(nearby, viewBounds(Number(lat), Number(lon), Number(zoom), viewWidth, viewHeight)) : nearby;
      return `/load_and_zoom?${boundsQuery(area)}`;
    },
  },

  josmview: { // moves JOSM to the visible area without downloading, so it works at any zoom
    link: "127.0.0.1:8111",
    category: "edit",
    httpOnly: true,
    remoteControl: true,
    paramOpts: [],
    buildPath: ({ lat, lon, zoom, viewWidth, viewHeight }) => {
      if (!lat || !lon || !zoom) return undefined;
      return `/zoom?${boundsQuery(viewBounds(Number(lat), Number(lon), Number(zoom), viewWidth, viewHeight))}`;
    },
  },

  level0: {
    link: "level0.osmz.ru",
    category: "edit",
    httpOnly: true,
    paramOpts: [
      { ordered: "/?url=n{nodeId}" },
      { ordered: "/?url=w{wayId}!" },
      { ordered: "/?url=r{relationId}" },
      { ordered: "/?url=changeset/{changesetId}" },
      { ordered: "/?url=map={zoom}/{lat}/{lon}" },
      //In the future, there might be a permalink for the mini-map: https://github.com/Zverik/Level0/issues/16
    ],
    disabledByDefault: true, // not recommended for beginners
  },

  osmrelationanalyzer: {
    link: "ra.osmsurround.org",
    category: "quality",
    httpOnly: true,
    paramOpts: [
      { ordered: "/analyzeRelation", unordered: { relationId: "relationId" } }
    ],
    extractors: {
      //TODO: getValues - we can get userName if it's a changeset analysis and maybe map coordinates on both cases
    },
  },

  osmroutemanager: {
    link: "osmrm.openstreetmap.de",
    category: "quality",
    paramOpts: [
      { ordered: "/relation.jsp", unordered: { relationId: "id" } }
    ],
    extractors: {
      //TODO: getValues - get user that change this relation for the last time
    },
    disabledByDefault: true, // doesn't work for most relations
  },

  osmose: { // Note: has support for languages
    link: "osmose.openstreetmap.fr/map",
    category: "quality",
    paramOpts: [
      { ordered: "/#zoom={zoom}&lat={lat}&lon={lon}" },
      { ordered: "zoom={zoom}&lat={lat}&lon={lon}" }, // input-only
    ],
    extractors: {
      getPermalink: getPermalinkBySelector("[class*=permalink] a"),
      //TODO: getValues - get parameters from URL because there is a language prefix between /map and /#zoom
    },
  },

  osminspector: {
    link: "tools.geofabrik.de/osmi",
    category: "quality",
    paramOpts: [urlPattern1],
    maxZoom: 18,
    extractors: {
      getPermalink: getPermalinkBySelector("a#permalink")
    },
  },

  osmchangetiles: {
    link: "resultmaps.neis-one.org",
    category: "history",
    paramOpts: [
      { ordered: "/osm-change-tiles#{zoom}/{lat}/{lon}" },
      { ordered: "#{zoom}/{lat}/{lon}" }, // input-only
    ]
  },

  missingmaps: {
    link: "www.missingmaps.org",
    category: "history",
    paramOpts: [
      { ordered: "/users/#/{userName}" },
      { ordered: "/users/#/{userName}/badges" },
    ],
  },

  osmlanevisualizer: {
    link: "osm.mueschelsoft.de/lanes",
    category: "quality",
    paramOpts: [
      { ordered: "/", unordered: { "relationId": "relid" } },
      { ordered: "/", unordered: { "wayId": "wayid" } },
    ],
    httpOnly: true, // mini-map won't load in HTTPS
    disabledByDefault: true, // doesn't work for most relations
  },

  waymarkedtrailsHiking: {
    link: "hiking.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  waymarkedtrailsCycling: {
    link: "cycling.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  waymarkedtrailsMtb: {
    link: "mtb.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  waymarkedtrailsSkating: {
    link: "skating.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  waymarkedtrailsRiding: {
    link: "riding.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  waymarkedtrailsSlopes: {
    link: "slopes.waymarkedtrails.org",
    category: "thematic",
    paramOpts: [
      { ordered: "/#?map={zoom}/{lat}/{lon}" },
      { ordered: "map={zoom}/{lat}/{lon}" }, // input-only; also matches route pages (#route?id=…&map=…)
    ],
  },

  osmosebyuser: {
    link: "osmose.openstreetmap.fr",
    category: "quality",
    paramOpts: [
      { ordered: "/en/byuser/{userName}" },
    ],
  },
};

export type Bounds = Record<"left" | "right" | "top" | "bottom", number>;

/** Square extending `meters` to each side of the position. */
export function boxAround(lat: number, lon: number, meters: number): Bounds {
  const metersPerDegree = 111320; // of latitude, and of longitude on the equator
  const halfHeight = meters / metersPerDegree;
  const halfWidth = meters / (metersPerDegree * Math.max(Math.cos(lat * Math.PI / 180), 0.01));
  return {
    left: lon - halfWidth,
    right: lon + halfWidth,
    top: Math.min(lat + halfHeight, 85),
    bottom: Math.max(lat - halfHeight, -85),
  };
}

/**
 * Area shown by a map of `width` × `height` pixels centered on the position, at the zoom of osm.org (256 px tiles,
 * Web Mercator). The size of the browser tab is used, so it's a bit larger than the map when the page has a sidebar.
 */
export function viewBounds(lat: number, lon: number, zoom: number, width = "1280", height = "800"): Bounds {
  const worldSize = 256 * 2 ** zoom;
  const sin = Math.sin(Math.max(Math.min(lat, 85), -85) * Math.PI / 180);
  const x = (lon + 180) / 360 * worldSize;
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * worldSize;
  const lonAt = (px: number) => px / worldSize * 360 - 180;
  const latAt = (py: number) => Math.atan(Math.sinh(Math.PI - 2 * Math.PI * py / worldSize)) * 180 / Math.PI;
  const halfWidth = Number(width) / 2, halfHeight = Number(height) / 2;
  return {
    left: Math.max(lonAt(x - halfWidth), -180),
    right: Math.min(lonAt(x + halfWidth), 180),
    top: Math.min(latAt(y - halfHeight), 85),
    bottom: Math.max(latAt(y + halfHeight), -85),
  };
}

function intersection(a: Bounds, b: Bounds): Bounds {
  return {
    left: Math.max(a.left, b.left),
    right: Math.min(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

function boundsQuery({ left, right, top, bottom }: Bounds): string {
  const round = (n: number) => n.toFixed(6);
  return `left=${round(left)}&right=${round(right)}&top=${round(top)}&bottom=${round(bottom)}`;
}

/**
 * Center and zoom of a "west,south,east,north" area shown in a map `width` pixels wide, as NASA Worldview writes it.
 * Worldview uses latitude and longitude as plane coordinates, so the zoom comes from the degrees of longitude per pixel.
 */
export function positionFromBounds(bounds: string | null, width: number): Partial<Record<OsmAttribute, string>> | undefined {
  const [west, south, east, north] = (bounds ?? "").split(",").map(Number);
  if (![west, south, east, north].every(Number.isFinite) || !(east > west) || !(width > 0)) return undefined;
  const zoom = Math.log2(360 * width / (256 * (east - west)));
  return {
    lat: ((south + north) / 2).toFixed(6),
    lon: ((west + east) / 2).toFixed(6),
    zoom: Math.min(Math.max(Math.round(zoom), 0), 22).toString(),
  };
}

/** Vertical field of view of the Google Earth camera, in degrees ("35y" in its addresses). */
const googleEarthFieldOfView = 35;

/** Distance from which the Google Earth camera, looking straight down, shows the same height as osm.org at `zoom`. */
export function googleEarthDistance(zoom: number, lat: number, windowHeight: number): number {
  const visibleHeight = 156543.03392 * Math.cos(lat * Math.PI / 180) * windowHeight / 2 ** zoom;
  return visibleHeight / (2 * Math.tan(googleEarthFieldOfView / 2 * Math.PI / 180));
}

/** Zoom of osm.org that shows what the Google Earth camera shows from `distance` meters with a `fieldOfView` (degrees). */
export function zoomFromGoogleEarthDistance(distance: number, fieldOfView: number, lat: number, windowHeight: number): number | undefined {
  return zoomFromGoogleMeters(2 * distance * Math.tan(fieldOfView / 2 * Math.PI / 180), lat, windowHeight);
}

/**
 * Google Maps writes "@lat,lon,{meters}m" for the satellite view: the ground distance covered by the window height.
 * meters = 156543.03 (meters per pixel at zoom 0 on the equator) × cos(latitude) × window height ÷ 2^zoom
 */
export function zoomFromGoogleMeters(meters: number, lat: number, windowHeight: number): number | undefined {
  if (!(meters > 0) || !(windowHeight > 0) || !Number.isFinite(lat)) return undefined;
  const zoom = Math.log2(156543.03392 * Math.cos(lat * Math.PI / 180) * windowHeight / meters);
  return Math.min(Math.max(Math.round(zoom), 0), 22);
}

/**
 * Parses GeoHack "params", used by Wikipedia coordinate links, e.g. "48.8566;2.3522",
 * "48_51_24_N_2_21_03_E_type:city" or "-15.79_-47.88_region:BR".
 */
export function parseGeohackParams(params: string): { lat: number; lon: number; type?: string } | undefined {
  const [coordinates, ...rest] = params.split(/_(?=[a-z]+:)/i);
  const type = rest.map((p) => p.match(/^type:([a-z0-9]+)/i)?.[1]).find(Boolean);
  if (coordinates.includes(";")) {
    const [lat, lon] = coordinates.split(";").map(Number);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon, type } : undefined;
  }
  const parts = coordinates.split("_").filter(Boolean);
  const latEnd = parts.findIndex((p) => /^[NS]$/i.test(p));
  if (latEnd === -1) {
    const [lat, lon] = parts.map(Number);
    return parts.length === 2 && Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon, type } : undefined;
  }
  const lonEnd = parts.findIndex((p, i) => i > latEnd && /^[EW]$/i.test(p));
  if (lonEnd === -1) return undefined;
  const toDecimal = (dms: string[], hemisphere: string) => {
    const [d = 0, m = 0, sec = 0] = dms.map(Number);
    const value = d + m / 60 + sec / 3600;
    return /^[SW]$/i.test(hemisphere) ? -value : value;
  };
  const lat = toDecimal(parts.slice(0, latEnd), parts[latEnd]);
  const lon = toDecimal(parts.slice(latEnd + 1, lonEnd), parts[lonEnd]);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon, type } : undefined;
}

const zoomByGeohackType: Record<string, number> = {
  country: 5, state: 7, adm1st: 7, adm2nd: 9, adm3rd: 11, isle: 11, city: 12, mountain: 13, waterbody: 12, river: 12,
  airport: 14, railwaystation: 16, landmark: 17, edu: 17,
  camera: 17, // where a Wikimedia Commons photo was taken
};

/** Coordinates of the current Wikidata item (property P625), Wikipedia article or Wikimedia Commons file. */
export function wikimediaCoordinates(document: Document): Partial<Record<OsmAttribute, string>> | undefined {
  // Wikidata: each P625 statement links to Special:Map/{zoom}/{lat}/{lon}; skip deprecated statements
  const statements = [...document.querySelectorAll("#P625 .wikibase-statementview")];
  const statement = statements.find((s) => !s.querySelector(".wikibase-rankselector-deprecated")) ?? statements[0];
  const mapLink = statement?.querySelector<HTMLAnchorElement>('a[href*="Special:Map/"]');
  const map = mapLink?.href.match(/Special:Map\/([0-9.]+)\/(-?[0-9.]+)\/(-?[0-9.]+)/);
  if (map) return { zoom: map[1], lat: map[2], lon: map[3] };

  // Wikipedia: the article's coordinates (shown next to the title) are either an interactive map link
  // with the position in data attributes (e.g. Portuguese Wikipedia) or a link to GeoHack (e.g. English Wikipedia).
  // Wikimedia Commons: the "Camera location" and "Object location" boxes of a file link to GeoHack, the camera first
  const mapLinkOfArticle = document.querySelector<HTMLElement>("#coordinates .mw-kartographer-maplink[data-lat][data-lon]");
  if (mapLinkOfArticle) {
    const { lat, lon, zoom } = mapLinkOfArticle.dataset;
    if (lat && lon) return { lat, lon, zoom: zoom || "15" };
  }
  const geohackLink = document.querySelector<HTMLAnchorElement>('#coordinates a[href*="geohack"], a[href*="geohack.toolforge.org"]');
  const params = geohackLink && new URL(geohackLink.href).searchParams.get("params");
  const position = params ? parseGeohackParams(params) : undefined;
  if (!position) return undefined;
  const zoom = (position.type && zoomByGeohackType[position.type.toLowerCase()]) || 15;
  return { lat: position.lat.toFixed(6), lon: position.lon.toFixed(6), zoom: zoom.toString() };
}

function getPermalinkBySelector(selector: string) {
  return function (document: Document) {
    const permalink = document.querySelector(selector) as HTMLAnchorElement;
    return permalink && permalink.href;
  }
}

function openLayers_getPermalink() {
  return getPermalinkBySelector("[id*=Permalink] a");
}
