import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { imageUpload, bulkUpload } from '../middleware/upload';
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from '../controllers/productController';
import { bulkUploadProductsSync, downloadBulkUploadSampleCsv, downloadBulkUploadSampleXlsx } from '../controllers/bulkUploadController';
import { downloadCsvReport, downloadXlsxReport } from '../controllers/reportController';

const router = Router();

router.use(authMiddleware);

router.post('/', imageUpload.single('image'), createProduct);
router.get('/', getProducts);
router.get('/reports/csv', downloadCsvReport);
router.get('/reports/xlsx', downloadXlsxReport);
router.get('/bulk-upload/sample/csv', downloadBulkUploadSampleCsv);
router.get('/bulk-upload/sample/xlsx', downloadBulkUploadSampleXlsx);
router.post('/bulk-upload', bulkUpload.single('file'), bulkUploadProductsSync);
router.get('/:id', getProductById);
router.put('/:id', imageUpload.single('image'), updateProduct);
router.delete('/:id', deleteProduct);

export default router;
