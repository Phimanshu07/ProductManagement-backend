import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Category, Product, User } from '../models';
import { AuthRequest } from '../middleware/auth';

export async function createCategory(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name } = req.body;

    if (!name) {
      res.status(400).json({ message: 'Category name is required' });
      return;
    }

    const category = await Category.create({
      unique_id: uuidv4(),
      name,
      user_id: req.userId!,
    });

    res.status(201).json({
      message: 'Category created successfully',
      category: {
        id: category.id,
        unique_id: category.unique_id,
        name: category.name,
        user_id: category.user_id,
      },
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function getCategories(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const categories = await Category.findAll({
      order: [['name', 'ASC']],
      include: [{ model: User, as: 'creator', attributes: ['id', 'email'] }],
    });

    res.json(
      categories.map((category) => {
        const data = category.get({ plain: true });
        return {
          ...data,
          created_by_email: category.creator?.email,
          creator: undefined,
        };
      })
    );
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function getCategoryById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const category = await Category.findByPk(id);

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    res.json(category);
  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function updateCategory(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name) {
      res.status(400).json({ message: 'Category name is required' });
      return;
    }

    const category = await Category.findByPk(id);

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    category.name = name;
    await category.save();

    res.json({ message: 'Category updated successfully' });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}

export async function deleteCategory(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;

    const productCount = await Product.count({ where: { category_id: id } });

    if (productCount > 0) {
      res.status(400).json({ message: 'Cannot delete category with existing products' });
      return;
    }

    const deleted = await Category.destroy({ where: { id } });

    if (deleted === 0) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
}
