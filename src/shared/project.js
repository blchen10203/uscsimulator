import { ORIGIN } from './config.js';

const R = 6378137;
const RAD = Math.PI / 180;
const COS = Math.cos(ORIGIN.lat * RAD);

// Equirectangular around the origin: x east, z south, in metres.
export function toLocal(lon, lat) {
  return [(lon - ORIGIN.lon) * RAD * R * COS, -(lat - ORIGIN.lat) * RAD * R];
}

export function toLonLat(x, z) {
  return [ORIGIN.lon + x / (RAD * R * COS), ORIGIN.lat - z / (RAD * R)];
}
