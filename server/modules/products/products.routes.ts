import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import {
  archiveProduct,
  createCategory,
  createProduct,
  deleteCategory,
  listCategories,
  listProducts,
  listPublicProducts,
  updateCategory,
  updateProduct,
} from './products.service';
import {
  categoryIdSchema,
  categorySchema,
  productIdSchema,
  productQuerySchema,
  productSchema,
  type ProductQueryInput,
} from './products.schema';

const router = Router();

router.get('/public', async (_req, res) => {
  sendSuccess(res, await listPublicProducts(), 'Public product price list retrieved');
});

router.use(authenticate, requirePermission('products:manage'));

router.get('/categories', async (_req, res) => {
  sendSuccess(res, await listCategories(), 'Categories retrieved');
});

router.post('/categories', validate({ body: categorySchema }), async (req, res) => {
  sendSuccess(res, await createCategory(req.body), 'Category created', 201);
});

router.patch(
  '/categories/:id',
  validate({ params: categoryIdSchema, body: categorySchema }),
  async (req, res) => {
    sendSuccess(res, await updateCategory(req.params.id as string, req.body), 'Category updated');
  },
);

router.delete('/categories/:id', validate({ params: categoryIdSchema }), async (req, res) => {
  await deleteCategory(req.params.id as string);
  sendSuccess(res, null, 'Category deleted');
});

router.get('/', validate({ query: productQuerySchema }), async (req, res) => {
  const { products, meta } = await listProducts(req.query as unknown as ProductQueryInput);
  sendSuccess(res, products, 'Products retrieved', 200, meta);
});

router.post('/', validate({ body: productSchema }), async (req, res) => {
  sendSuccess(res, await createProduct(req.body), 'Product created', 201);
});

router.patch(
  '/:id',
  validate({ params: productIdSchema, body: productSchema }),
  async (req, res) => {
    sendSuccess(res, await updateProduct(req.params.id as string, req.body), 'Product updated');
  },
);

router.delete('/:id', validate({ params: productIdSchema }), async (req, res) => {
  sendSuccess(res, await archiveProduct(req.params.id as string), 'Product archived');
});

export default router;
