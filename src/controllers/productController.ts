import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Category, Product, User, buildProductFilterWhere, toProductWithCategory } from '../models';
import { AuthRequest } from '../middleware/auth';

const productIncludes = [
  { model: Category, as: 'category', attributes: ['name', 'unique_id'] },
  { model: User, as: 'creator', attributes: ['email'] },
];

export async function createProduct(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name, price, category_id } = req.body;
    const image = req.file ? `/uploads/${req.file.filename}` : null;

    if (!name || price === undefined || !category_id) {
      res.status(400).json({ message: 'Name, price, and category_id are required' });
      return;
    }

    const category = await Category.findByPk(category_id);

    if (!category) {
      res.status(400).json({ message: 'Category not found' });
      return;
    }

    const uniqueId = uuidv4();
    const product = await Product.create({
      unique_id: uniqueId,
      name,
      image,
      price: Number(price),
      category_id: Number(category_id),
      user_id: req.userId!,
    });

    res.status(201).json({
      message: 'Product created successfully',
      product: {
        id: product.id,
        unique_id: product.unique_id,
        name: product.name,
        image: product.image,
        price: Number(product.price),
        category_id: product.category_id,
        user_id: product.user_id,
      },
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function getProducts(req: AuthRequest, res: Response): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
    const sortOrder = (req.query.sortOrder as string)?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    const search = (req.query.search as string)?.trim() || '';
    const categoryId = req.query.categoryId as string;
    const offset = (page - 1) * limit;

    const where = buildProductFilterWhere(search, categoryId);

    const { count, rows } = await Product.findAndCountAll({
      where,
      include: productIncludes,
      order: [['price', sortOrder]],
      limit,
      offset,
    });

    res.json({
      data: rows.map(toProductWithCategory),
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function getProductById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const product = await Product.findByPk(id, {
      include: productIncludes,
    });

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    res.json(toProductWithCategory(product));
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function updateProduct(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, price, category_id } = req.body;

    const product = await Product.findByPk(id);

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    if (name) {
      product.name = name;
    }

    if (price !== undefined) {
      product.price = Number(price);
    }

    if (category_id) {
      const category = await Category.findByPk(category_id);

      if (!category) {
        res.status(400).json({ message: 'Category not found' });
        return;
      }

      product.category_id = Number(category_id);
    }

    if (req.file) {
      product.image = `/uploads/${req.file.filename}`;
    }

    if (!name && price === undefined && !category_id && !req.file) {
      res.status(400).json({ message: 'No fields to update' });
      return;
    }

    await product.save();
    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function deleteProduct(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const deleted = await Product.destroy({ where: { id } });

    if (deleted === 0) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}
