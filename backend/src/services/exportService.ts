import PDFDocument from 'pdfkit';
import { Pool } from 'pg';
import { createLogger } from '../utils/logger';
import fs from 'fs';
import path from 'path';

const logger = createLogger('ExportService');

export class ExportService {
  /**
   * Export PI Plan to PDF
   */
  async exportPIPlanToPDF(
    pool: Pool,
    piId: string,
    tenantId: string
  ): Promise<Buffer> {
    // Get PI data
    const piResult = await pool.query(
      `SELECT p.*, a.name as art_name
       FROM pis p
       JOIN arts a ON p.art_id = a.id
       WHERE p.id = $1 AND p.tenant_id = $2`,
      [piId, tenantId]
    );

    if (piResult.rows.length === 0) {
      throw new Error('PI not found');
    }

    const pi = piResult.rows[0];

    // Get iterations
    const iterationsResult = await pool.query(
      'SELECT * FROM iterations WHERE pi_id = $1 ORDER BY iteration_number',
      [piId]
    );

    // Get objectives
    const objectivesResult = await pool.query(
      'SELECT * FROM pi_objectives WHERE pi_id = $1',
      [piId]
    );

    // Get work items by iteration
    const workItemsResult = await pool.query(
      `SELECT w.*, i.name as iteration_name, t.name as team_name
       FROM work_items w
       LEFT JOIN iterations i ON w.iteration_id = i.id
       LEFT JOIN teams t ON w.team_id = t.id
       WHERE w.pi_id = $1
       ORDER BY i.iteration_number, w.type, w.created_at`,
      [piId]
    );

    // Create PDF
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));

    // Header
    doc.fontSize(20).text(`PI Plan: ${pi.name}`, { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`ART: ${pi.art_name}`, { align: 'center' });
    doc.text(`Period: ${new Date(pi.start_date).toLocaleDateString()} - ${new Date(pi.end_date).toLocaleDateString()}`);
    doc.text(`Status: ${pi.status}`);
    doc.moveDown();

    // Objectives
    if (objectivesResult.rows.length > 0) {
      doc.fontSize(16).text('PI Objectives', { underline: true });
      doc.moveDown(0.5);
      objectivesResult.rows.forEach((obj: any) => {
        doc.fontSize(12).text(`• ${obj.title}`, { indent: 20 });
        if (obj.description) {
          doc.fontSize(10).text(obj.description, { indent: 40 });
        }
        doc.text(`Business Value: ${obj.business_value || 'N/A'}`, { indent: 40 });
        if (obj.is_stretch) {
          doc.fillColor('red');
          doc.text('(Stretch Objective)', { indent: 40 });
          doc.fillColor('black');
        }
        doc.moveDown(0.5);
      });
      doc.moveDown();
    }

    // Iterations and Work Items
    const iterations = iterationsResult.rows;
    for (const iteration of iterations) {
      doc.addPage();
      doc.fontSize(16).text(`Iteration ${iteration.iteration_number}: ${iteration.name}`, { underline: true });
      doc.text(`${new Date(iteration.start_date).toLocaleDateString()} - ${new Date(iteration.end_date).toLocaleDateString()}`);
      doc.moveDown();

      const iterationWorkItems = workItemsResult.rows.filter((wi: any) => wi.iteration_id === iteration.id);
      
      if (iterationWorkItems.length > 0) {
        // Group by team
        const byTeam = iterationWorkItems.reduce((acc: any, wi: any) => {
          const team = wi.team_name || 'Unassigned';
          if (!acc[team]) acc[team] = [];
          acc[team].push(wi);
          return acc;
        }, {});

        for (const [team, items] of Object.entries(byTeam)) {
          doc.fontSize(14).text(`Team: ${team}`, { underline: true });
          doc.moveDown(0.5);
          (items as any[]).forEach((item: any) => {
            doc.fontSize(12).text(`[${item.type.toUpperCase()}] ${item.title}`, { indent: 20 });
            if (item.description) {
              doc.fontSize(10).text(item.description.substring(0, 200), { indent: 40 });
            }
            doc.text(`Status: ${item.status} | Points: ${item.story_points || 'N/A'}`, { indent: 40 });
            doc.moveDown(0.5);
          });
          doc.moveDown();
        }
      } else {
        doc.text('No work items assigned', { indent: 20 });
      }
    }

    doc.end();

    return new Promise((resolve, reject) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      doc.on('error', reject);
    });
  }

  /**
   * Export Program Board to PDF
   */
  async exportProgramBoardToPDF(
    pool: Pool,
    piId: string,
    tenantId: string
  ): Promise<Buffer> {
    // Get PI and iterations
    const piResult = await pool.query(
      `SELECT p.*, a.name as art_name
       FROM pis p
       JOIN arts a ON p.art_id = a.id
       WHERE p.id = $1 AND p.tenant_id = $2`,
      [piId, tenantId]
    );

    if (piResult.rows.length === 0) {
      throw new Error('PI not found');
    }

    const pi = piResult.rows[0];

    const iterationsResult = await pool.query(
      'SELECT * FROM iterations WHERE pi_id = $1 ORDER BY iteration_number',
      [piId]
    );

    // Get teams
    const teamsResult = await pool.query(
      `SELECT DISTINCT t.id, t.name
       FROM teams t
       JOIN work_items w ON w.team_id = t.id
       WHERE w.pi_id = $1
       ORDER BY t.name`,
      [piId]
    );

    // Get features by team and iteration
    const featuresResult = await pool.query(
      `SELECT w.*, i.iteration_number, t.name as team_name
       FROM work_items w
       JOIN iterations i ON w.iteration_id = i.id
       JOIN teams t ON w.team_id = t.id
       WHERE w.pi_id = $1 AND w.type = 'feature'
       ORDER BY t.name, i.iteration_number`,
      [piId]
    );

    // Get dependencies
    const depsResult = await pool.query(
      `SELECT d.*, 
              ws.title as source_title, wt.title as target_title
       FROM dependencies d
       LEFT JOIN work_items ws ON d.source_id = ws.id AND d.source_type = 'work_item'
       LEFT JOIN work_items wt ON d.target_id = wt.id AND d.target_type = 'work_item'
       WHERE d.tenant_id = $1
       AND (d.source_id::text LIKE $2 OR d.target_id::text LIKE $2)`,
      [tenantId, `%${piId}%`]
    );

    // Create PDF
    const doc = new PDFDocument({ margin: 50, size: 'A3', layout: 'landscape' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));

    // Header
    doc.fontSize(20).text(`Program Board: ${pi.name}`, { align: 'center' });
    doc.moveDown();

    // Create table structure
    const teams = teamsResult.rows;
    const iterations = iterationsResult.rows;
    const cellWidth = (doc.page.width - 100) / (iterations.length + 1);
    const cellHeight = 40;
    let yPos = 150;

    // Header row
    doc.fontSize(10).text('Team', 50, yPos);
    let xPos = 50 + cellWidth;
    iterations.forEach((iter: any) => {
      doc.text(`I${iter.iteration_number}`, xPos, yPos, { width: cellWidth - 10, align: 'center' });
      xPos += cellWidth;
    });
    yPos += cellHeight;

    // Team rows
    teams.forEach((team: any) => {
      doc.text(team.name, 50, yPos, { width: cellWidth - 10 });
      xPos = 50 + cellWidth;

      iterations.forEach((iter: any) => {
        const teamFeatures = featuresResult.rows.filter(
          (f: any) => f.team_id === team.id && f.iteration_id === iter.id
        );

        if (teamFeatures.length > 0) {
          let featureY = yPos + 5;
          teamFeatures.forEach((feature: any) => {
            doc.fontSize(8).text(
              feature.title.substring(0, 30),
              xPos,
              featureY,
              { width: cellWidth - 10, height: 15 }
            );
            featureY += 15;
          });
        }

        // Draw cell border
        doc.rect(xPos - 5, yPos - 5, cellWidth, cellHeight).stroke();
        xPos += cellWidth;
      });

      yPos += cellHeight;
    });

    // Dependencies section
    if (depsResult.rows.length > 0) {
      doc.addPage();
      doc.fontSize(16).text('Dependencies', { underline: true });
      doc.moveDown();
      depsResult.rows.forEach((dep: any) => {
        doc.fontSize(12).text(`• ${dep.source_title || 'N/A'} → ${dep.target_title || 'N/A'}`);
        doc.fontSize(10).text(`   Type: ${dep.dependency_type} | Status: ${dep.status}`, { indent: 20 });
        doc.moveDown(0.5);
      });
    }

    doc.end();

    return new Promise((resolve, reject) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      doc.on('error', reject);
    });
  }

  /**
   * Export Objectives to CSV
   */
  async exportObjectivesToCSV(
    pool: Pool,
    piId: string,
    tenantId: string
  ): Promise<string> {
    const objectivesResult = await pool.query(
      `SELECT o.*, p.name as pi_name
       FROM pi_objectives o
       JOIN pis p ON o.pi_id = p.id
       WHERE o.pi_id = $1 AND o.tenant_id = $2
       ORDER BY o.business_value DESC, o.created_at`,
      [piId, tenantId]
    );

    // CSV header
    const headers = ['PI', 'Title', 'Description', 'Business Value', 'Stretch', 'Confidence %'];
    const rows = [headers.join(',')];

    // CSV rows
    objectivesResult.rows.forEach((obj: any) => {
      const row = [
        `"${obj.pi_name}"`,
        `"${obj.title.replace(/"/g, '""')}"`,
        `"${(obj.description || '').replace(/"/g, '""')}"`,
        obj.business_value || '',
        obj.is_stretch ? 'Yes' : 'No',
        obj.confidence_percentage || '',
      ];
      rows.push(row.join(','));
    });

    return rows.join('\n');
  }

  /**
   * Export Risks to CSV
   */
  async exportRisksToCSV(
    pool: Pool,
    piId: string,
    tenantId: string
  ): Promise<string> {
    const risksResult = await pool.query(
      `SELECT r.*, u.email as owner_email
       FROM risks r
       LEFT JOIN users u ON r.owner_id = u.id
       WHERE r.pi_id = $1 AND r.tenant_id = $2
       ORDER BY r.created_at DESC`,
      [piId, tenantId]
    );

    const headers = ['Title', 'Description', 'ROAM State', 'Status', 'Owner', 'Due Date', 'Impact', 'Probability'];
    const rows = [headers.join(',')];

    risksResult.rows.forEach((risk: any) => {
      const row = [
        `"${risk.title.replace(/"/g, '""')}"`,
        `"${(risk.description || '').replace(/"/g, '""')}"`,
        risk.roam_state,
        risk.status,
        risk.owner_email || '',
        risk.due_date || '',
        risk.impact || '',
        risk.probability || '',
      ];
      rows.push(row.join(','));
    });

    return rows.join('\n');
  }
}

export const exportService = new ExportService();

