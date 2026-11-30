import { Hono } from 'hono';
import { listCities, listCountries, listStates } from './geo.service';

/** Routes géographiques publiques : nécessaires à l'onboarding, avant toute session. */
const geoRoutes = new Hono();

geoRoutes.get('/geo/countries', (c) => c.json(listCountries()));
geoRoutes.get('/geo/states/:countryCode', (c) => c.json(listStates(c.req.param('countryCode'))));
geoRoutes.get('/geo/cities/:countryCode', (c) => c.json(listCities(c.req.param('countryCode'))));
geoRoutes.get('/geo/cities/:countryCode/:stateCode', (c) =>
  c.json(listCities(c.req.param('countryCode'), c.req.param('stateCode'))));

export { geoRoutes };
