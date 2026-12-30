// How the map looks. Change anything here and save: the map updates by itself.
// Colors are hex codes. Try some at https://htmlcolorcodes.com

export const MAP_LOOK = {
  // The map's base style. To use one you drew in Mapbox Studio, paste its "mapbox://styles/..." link here.
  // The settings in `basemap` below only work with styles built on Mapbox Standard.
  style: "mapbox://styles/mapbox/standard",

  basemap: {
    theme: "default", // "default", "faded" or "monochrome"
    lightPreset: "day", // "dawn", "day", "dusk" or "night"
    font: "Inter",

    colorLand: "#f7f8fa",
    colorWater: "#dbe6f2",
    colorGreenspace: "#edf2ec",
    colorMotorways: "#c3cad5",
    colorTrunks: "#d5dae2",
    colorRoads: "#e6e9ee",

    showRoadLabels: true, // I-85, US 29...
    showPlaceLabels: true, // cities and states
    showPointOfInterestLabels: false, // shops, parks...
    showTransitLabels: false,
    showPedestrianRoads: false,
    show3dObjects: false,
  },

  tilt: 0, // 0 is straight down, 60 is a low 3D view

  route: { color: "#2457ff", width: 6, edgeColor: "#ffffff", edgeWidth: 10 },
  truck: { color: "#2457ff", size: 46, driveSeconds: 5 }, // driveSeconds: how long the drive along the route takes

  traffic: {
    show: true,
    width: 2.5,
    moderate: "#f5b83d",
    heavy: "#ef6a3a",
    severe: "#c62828",
  },
};
