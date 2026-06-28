import { Response } from "express";
import csv from "csv-parser";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import { v4 as uuidv4 } from "uuid";
import { Transaction } from "sequelize";
import { sequelize, Category, Product } from "../models";
import { AuthRequest } from "../middleware/auth";

interface BulkProductRow {
  name: string;
  price: number;
  category_name: string;
  image?: string;
}

const BATCH_SIZE = 500;

const SAMPLE_BULK_PRODUCTS: BulkProductRow[] = [
  {
    name: "iPhone 15",
    price: 999.99,
    category_name: "Electronics",
    image: "https://example.com/iphone.jpg",
  },
];

async function parseCsv(buffer: Buffer): Promise<BulkProductRow[]> {
  return new Promise((resolve, reject) => {
    const rows: BulkProductRow[] = [];
    const stream = Readable.from(buffer);

    stream
      .pipe(csv())
      .on("data", (row: Record<string, string>) => {
        const name = row.name || row.Name || row.product_name;
        const price = parseFloat(row.price || row.Price);
        const categoryName = row.category_name || row.category || row.Category;
        const image = row.image || row.Image || "";

        if (name && !isNaN(price) && categoryName) {
          rows.push({
            name,
            price,
            category_name: categoryName,
            image: image || undefined,
          });
        }
      })
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

async function parseXlsx(buffer: Buffer): Promise<BulkProductRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const worksheet = workbook.worksheets[0];
  const rows: BulkProductRow[] = [];

  if (!worksheet) return rows;

  const headers: string[] = [];
  worksheet.getRow(1).eachCell((cell, colNumber) => {
    headers[colNumber] = String(cell.value || "")
      .toLowerCase()
      .trim();
  });

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const rowData: Record<string, string> = {};
    row.eachCell((cell, colNumber) => {
      const header = headers[colNumber];
      if (header) {
        rowData[header] = String(cell.value ?? "");
      }
    });

    const name = rowData.name || rowData.product_name;
    const price = parseFloat(rowData.price);
    const categoryName = rowData.category_name || rowData.category;

    if (name && !isNaN(price) && categoryName) {
      rows.push({
        name,
        price,
        category_name: categoryName,
        image: rowData.image || undefined,
      });
    }
  });

  return rows;
}

async function getOrCreateCategory(
  categoryName: string,
  userId: number,
  transaction: Transaction,
): Promise<number> {
  let category = await Category.findOne({
    where: { name: categoryName },
    transaction,
  });

  if (!category) {
    category = await Category.create(
      { unique_id: uuidv4(), name: categoryName, user_id: userId },
      { transaction },
    );
  }

  return category.id;
}

async function insertProductBatch(
  products: BulkProductRow[],
  userId: number,
): Promise<number> {
  if (products.length === 0) return 0;

  return sequelize.transaction(async (transaction) => {
    let inserted = 0;

    for (const product of products) {
      const categoryId = await getOrCreateCategory(
        product.category_name,
        userId,
        transaction,
      );

      await Product.create(
        {
          unique_id: uuidv4(),
          name: product.name,
          image: product.image || null,
          price: product.price,
          category_id: categoryId,
          user_id: userId,
        },
        { transaction },
      );
      inserted++;
    }

    return inserted;
  });
}

export async function downloadBulkUploadSampleCsv(
  _req: AuthRequest,
  res: Response,
): Promise<void> {
  try {
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=bulk-upload-sample.csv",
    );

    res.write("name,price,category_name,image\n");

    for (const row of SAMPLE_BULK_PRODUCTS) {
      const line = [
        `"${row.name.replace(/"/g, '""')}"`,
        row.price,
        `"${row.category_name.replace(/"/g, '""')}"`,
        row.image || "",
      ].join(",");
      res.write(`${line}\n`);
    }

    res.end();
  } catch (error) {
    console.error("Bulk upload sample CSV error:", error);
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to generate sample CSV" });
    }
  }
}

export async function downloadBulkUploadSampleXlsx(
  _req: AuthRequest,
  res: Response,
): Promise<void> {
  try {
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=bulk-upload-sample.xlsx",
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");

    worksheet.columns = [
      { header: "name", key: "name", width: 30 },
      { header: "price", key: "price", width: 12 },
      { header: "category_name", key: "category_name", width: 25 },
      { header: "image", key: "image", width: 40 },
    ];

    for (const row of SAMPLE_BULK_PRODUCTS) {
      worksheet.addRow({
        name: row.name,
        price: row.price,
        category_name: row.category_name,
        image: row.image || "",
      });
    }

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Bulk upload sample XLSX error:", error);
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to generate sample XLSX" });
    }
  }
}

export async function bulkUploadProducts(
  req: AuthRequest,
  res: Response,
): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ message: "No file uploaded" });
      return;
    }

    const ext = req.file.originalname.toLowerCase();
    let rows: BulkProductRow[];

    if (ext.endsWith(".csv")) {
      rows = await parseCsv(req.file.buffer);
    } else if (ext.endsWith(".xlsx") || ext.endsWith(".xls")) {
      rows = await parseXlsx(req.file.buffer);
    } else {
      res.status(400).json({ message: "Unsupported file format" });
      return;
    }

    if (rows.length === 0) {
      res.status(400).json({ message: "No valid product rows found in file" });
      return;
    }

    res.status(202).json({
      message: "Bulk upload started",
      totalRows: rows.length,
    });

    let totalInserted = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const inserted = await insertProductBatch(batch, req.userId!);
      totalInserted += inserted;
    }

    console.log(
      `Bulk upload completed: ${totalInserted}/${rows.length} products inserted`,
    );
  } catch (error) {
    console.error("Bulk upload error:", error);
    if (!res.headersSent) {
      res.status(500).json({ message: "Bulk upload failed" });
    }
  }
}

export async function bulkUploadProductsSync(
  req: AuthRequest,
  res: Response,
): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ message: "No file uploaded" });
      return;
    }

    const ext = req.file.originalname.toLowerCase();
    let rows: BulkProductRow[];

    if (ext.endsWith(".csv")) {
      rows = await parseCsv(req.file.buffer);
    } else if (ext.endsWith(".xlsx") || ext.endsWith(".xls")) {
      rows = await parseXlsx(req.file.buffer);
    } else {
      res.status(400).json({ message: "Unsupported file format" });
      return;
    }

    if (rows.length === 0) {
      res.status(400).json({ message: "No valid product rows found in file" });
      return;
    }

    let totalInserted = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const inserted = await insertProductBatch(batch, req.userId!);
      totalInserted += inserted;
    }

    res.json({
      message: "Bulk upload completed",
      totalRows: rows.length,
      inserted: totalInserted,
    });
  } catch (error) {
    console.error("Bulk upload error:", error);
    res.status(500).json({ message: "Bulk upload failed" });
  }
}
