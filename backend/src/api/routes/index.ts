import { Router } from 'express';
import authRoutes from './auth';
import tenantRoutes from './tenant';
import userRoutes from './user';
import artRoutes from './art';
import piRoutes from './pi';
import sprintRoutes from './sprint';
import workItemRoutes from './workItem';
import integrationRoutes from './integration';
import dashboardRoutes from './dashboard';
import billingRoutes from './billing';
import adminRoutes from './admin';
import exportRoutes from './export';
import riskRoutes from './risks';
import objectiveRoutes from './objectives';

const router = Router();

router.use('/auth', authRoutes);
router.use('/tenants', tenantRoutes);
router.use('/users', userRoutes);
router.use('/arts', artRoutes);
router.use('/pis', piRoutes);
router.use('/sprints', sprintRoutes);
router.use('/work-items', workItemRoutes);
router.use('/integrations', integrationRoutes);
router.use('/dashboards', dashboardRoutes);
router.use('/billing', billingRoutes);
router.use('/admin', adminRoutes);
router.use('/export', exportRoutes);
router.use('/risks', riskRoutes);
router.use('/objectives', objectiveRoutes);

export default router;

