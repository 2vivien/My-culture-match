import { Hono } from 'hono';
import { requestId } from './middleware/request-id';
import { httpLogger } from './middleware/logger';
import { errorHandler } from './middleware/error-handler';
import { metricsMiddleware, renderMetrics } from './infrastructure/monitoring/metrics';
import { cors } from './middleware/cors';
import { env } from './config/env';
import { healthModule } from './modules/health/health.module';
import { authModule } from './modules/auth/auth.routes';
import { onboardingModule } from './modules/onboarding/onboarding.routes';
import { usersModule } from './modules/users/users.routes';
import { settingsModule } from './modules/settings/settings.routes';
import { uploadsModule } from './modules/uploads/uploads.routes';
import { postsModule } from './modules/posts/posts.routes';
import { publicPostsModule } from './modules/posts/posts.public.routes';
import { tribesModule, tribuModule } from './modules/tribes/tribes.routes';
import { messagesRoutes } from './modules/messages/messages.routes';
import { messagesV2Routes } from './modules/messages/messages.v2.routes';
import { followsRoutes } from './modules/follows/follows.routes';
import { locationRoutes } from './modules/location/location.routes';
import { consentRoutes } from './modules/consent/consent.routes';
import { safetyRoutes } from './modules/safety/safety.routes';
import { loveRoutes } from './modules/love/love.routes';
import { agentRoutes } from './modules/agent/agent.routes';
import { notificationsRoutes } from './modules/notifications/notifications.routes';
import { storiesRoutes } from './modules/stories/stories.routes';
import { searchRoutes } from './modules/search/search.routes';
import { feedRoutes } from './modules/feed/feed.routes';
import { geoRoutes } from './modules/geo/geo.routes';
import { mapShareLinksRoutes, publicMapShareRoutes } from './modules/location/map-share-links.routes';
import { adminRoutes } from './modules/admin/admin.routes';
import { placesRoutes, placesAdminRoutes } from './modules/places/places.routes';
import { eventsRoutes } from './modules/events/events.routes';
import { reportsRoutes } from './modules/reports/reports.routes';
import { exploreRoutes } from './modules/explore/explore.routes';
import { relationshipMemoryRoutes } from './modules/relationship-memory/relationship-memory.routes';
import { cultureCardsModule } from './modules/culture-cards/culture-cards.routes';
import { translationModule } from './modules/translation/translation.routes';
import { exploreV2Routes } from './modules/recommendation/orchestration/explore-v2.routes';
import { communityFeedbackRoutes } from './modules/recommendation/routes/community-feedback.routes';
import { productEventsRoutes } from './modules/analytics/product-events.routes';

export type AppBindings = { Variables: { requestId: string; correlationId: string } };

export function createApp(): Hono<AppBindings> {
  const app = new Hono<AppBindings>();
  app.use('*', requestId); app.use('*', cors); app.use('*', httpLogger); app.use('*', metricsMiddleware);
  app.get('/metrics', (c) => { const auth=c.req.header('Authorization')?.replace(/^Bearer\s+/i,''); const xToken=c.req.header('X-Metrics-Token'); if(env.METRICS_TOKEN){if(auth!==env.METRICS_TOKEN&&xToken!==env.METRICS_TOKEN)return c.json({error:{code:'UNAUTHORIZED',message:'Token de métriques invalide'}},401);}else if(env.NODE_ENV==='production')return c.json({error:{code:'UNAUTHORIZED',message:'Métriques non exposées'}},401);return renderMetrics(); });
  app.route('/health', healthModule); app.route('/api/auth', authModule); app.route('/api/onboarding', onboardingModule); app.route('/api/users', usersModule); app.route('/api/settings', settingsModule); app.route('/api/uploads', uploadsModule);
  // Lectures publiques montées avant le module protégé (détail + commentaires).
  app.route('/api/posts', publicPostsModule);
  app.route('/api/posts', postsModule); app.route('/api/tribes', tribesModule); app.route('/api/tribu', tribuModule);
  // Routes publiques AVANT les modules /api à requireAuth global.
  app.route('/api', feedRoutes); app.route('/api', geoRoutes); app.route('/api', searchRoutes); app.route('/api', publicMapShareRoutes);
  const exploreModule = env.FEATURE_EXPLORE_V2 ? exploreV2Routes : exploreRoutes;
  app.route('/api', messagesRoutes); app.route('/api', messagesV2Routes); app.route('/api', followsRoutes); app.route('/api', locationRoutes); app.route('/api', mapShareLinksRoutes); app.route('/api', consentRoutes); app.route('/api', safetyRoutes); app.route('/api', loveRoutes); app.route('/api', agentRoutes); app.route('/api', notificationsRoutes); app.route('/api', storiesRoutes); app.route('/api', reportsRoutes); app.route('/api', exploreModule); app.route('/api', communityFeedbackRoutes); app.route('/api', productEventsRoutes); app.route('/api', relationshipMemoryRoutes); app.route('/api/culture-cards', cultureCardsModule); app.route('/api/translation', translationModule); app.route('/api/admin/places', placesAdminRoutes); app.route('/api/admin', adminRoutes); app.route('/api/places', placesRoutes); app.route('/api/events', eventsRoutes);
  app.notFound((c)=>c.json({error:{code:'NOT_FOUND',message:`Route introuvable : ${c.req.method} ${c.req.path}`}},404));
  app.onError(errorHandler); return app;
}