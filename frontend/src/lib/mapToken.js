// A Mapbox public token ("pk..."). It's meant to be seen by the browser, unlike the TomTom key.
export const mapToken = () => import.meta.env.VITE_MAPBOX_TOKEN ?? "";
