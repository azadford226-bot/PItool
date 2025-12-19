import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';
import { exportService } from '../../services/exportService';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// Export PI Plan to PDF
router.get('/pi/:piId/pdf', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { piId } = req.params;
    const pdfBuffer = await exportService.exportPIPlanToPDF(req.tenantPool, piId, req.tenantId!);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="pi-plan-${piId}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
});

// Export Program Board to PDF
router.get('/program-board/:piId/pdf', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { piId } = req.params;
    const pdfBuffer = await exportService.exportProgramBoardToPDF(req.tenantPool, piId, req.tenantId!);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="program-board-${piId}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
});

// Export Objectives to CSV
router.get('/objectives/:piId/csv', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { piId } = req.params;
    const csv = await exportService.exportObjectivesToCSV(req.tenantPool, piId, req.tenantId!);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="objectives-${piId}.csv"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

// Export Risks to CSV
router.get('/risks/:piId/csv', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { piId } = req.params;
    const csv = await exportService.exportRisksToCSV(req.tenantPool, piId, req.tenantId!);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="risks-${piId}.csv"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

export default router;

