import type { StyleSpecification } from 'maplibre-gl';

/**
 * Fond de carte par défaut : OpenFreeMap (open source, sans clé ni inscription).
 * https://tiles.openfreemap.org/styles/liberty est un style MapLibre complet
 * (tuiles vectorielles, sprite et glyphes) utilisable en dev comme en prod.
 *
 * VITE_MAP_TILES_URL permet de remplacer ce fond :
 *  - URL de style JSON (https://…/style.json) ;
 *  - ou modèle de tuiles raster (https://…/{z}/{x}/{y}.png), avec
 *    VITE_MAP_ATTRIBUTION obligatoire pour le crédit du fournisseur.
 */
const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function getMapStyle(): StyleSpecification | string {
  const configured = import.meta.env.VITE_MAP_TILES_URL?.trim();
  if (!configured) return DEFAULT_STYLE_URL;

  // Une URL contenant {z} est un modèle de tuiles raster : on construit le style.
  if (!configured.includes('{z}')) return configured;

  const attribution = import.meta.env.VITE_MAP_ATTRIBUTION?.trim();
  if (!attribution) {
    console.warn('[map] VITE_MAP_ATTRIBUTION est vide : renseigner le crédit exigé par le fournisseur de tuiles.');
  }
  return {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: [configured],
        tileSize: 256,
        attribution: attribution ?? '',
      },
    },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
  };
}
