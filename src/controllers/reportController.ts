import { Response } from 'express';
import ExcelJS from 'exceljs';
import { Category, Product, buildProductFilterWhere, toProductReportRow } from '../models';
import { AuthRequest } from '../middleware/auth';
import { formatReportDateTime } from '../utils/formatDateTime';
import { formatInrAmount } from '../utils/formatCurrency';

const STREAM_BATCH_SIZE = 1000;

export async function downloadCsvReport(req: AuthRequest, res: Response): Promise<void> {
  try {
    const categoryId = req.query.categoryId as string;
    const search = (req.query.search as string)?.trim() || '';
    const where = buildProductFilterWhere(search, categoryId);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=products-report.csv');

    res.write('Unique ID,Name,Price (INR),Category,Category ID,Image,Created At\n');

    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const rows = await Product.findAll({
        where,
        include: [{ model: Category, as: 'category', attributes: ['name', 'unique_id'] }],
        order: [['id', 'ASC']],
        limit: STREAM_BATCH_SIZE,
        offset,
      });

      if (rows.length === 0) {
        hasMore = false;
        break;
      }

      for (const product of rows) {
        const row = toProductReportRow(product);
        const line = [
          row.unique_id,
          `"${String(row.name).replace(/"/g, '""')}"`,
          `"${formatInrAmount(row.price).replace(/"/g, '""')}"`,
          `"${String(row.category_name).replace(/"/g, '""')}"`,
          row.category_unique_id,
          row.image || '',
          formatReportDateTime(row.created_at),
        ].join(',');
        res.write(line + '\n');
      }

      offset += STREAM_BATCH_SIZE;
      if (rows.length < STREAM_BATCH_SIZE) {
        hasMore = false;
      }
    }

    res.end();
  } catch (error) {
    console.error('CSV report error:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to generate CSV report' });
    }
  }
}

export async function downloadXlsxReport(req: AuthRequest, res: Response): Promise<void> {
  try {
    const categoryId = req.query.categoryId as string;
    const search = (req.query.search as string)?.trim() || '';
    const where = buildProductFilterWhere(search, categoryId);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename=products-report.xlsx');

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: res,
      useStyles: true,
    });

    const worksheet = workbook.addWorksheet('Products');

    worksheet.columns = [
      { header: 'Unique ID', key: 'unique_id', width: 38 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Price (INR)', key: 'price', width: 18 },
      { header: 'Category', key: 'category_name', width: 25 },
      { header: 'Category ID', key: 'category_unique_id', width: 38 },
      { header: 'Image', key: 'image', width: 40 },
      { header: 'Created At', key: 'created_at', width: 22 },
    ];

    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const rows = await Product.findAll({
        where,
        include: [{ model: Category, as: 'category', attributes: ['name', 'unique_id'] }],
        order: [['id', 'ASC']],
        limit: STREAM_BATCH_SIZE,
        offset,
      });

      if (rows.length === 0) {
        hasMore = false;
        break;
      }

      for (const product of rows) {
        const row = toProductReportRow(product);
        worksheet.addRow({
          unique_id: row.unique_id,
          name: row.name,
          price: formatInrAmount(row.price),
          category_name: row.category_name,
          category_unique_id: row.category_unique_id,
          image: row.image || '',
          created_at: formatReportDateTime(row.created_at),
        }).commit();
      }

      offset += STREAM_BATCH_SIZE;
      if (rows.length < STREAM_BATCH_SIZE) {
        hasMore = false;
      }
    }

    await worksheet.commit();
    await workbook.commit();
  } catch (error) {
    console.error('XLSX report error:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to generate XLSX report' });
    }
  }
}
