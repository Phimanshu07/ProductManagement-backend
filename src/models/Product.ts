import { DataTypes, Model, Optional, Op, WhereOptions } from 'sequelize';
import sequelize from '../config/database';
import Category, { CATEGORIES_TABLE, CategoryAttributes } from './Category';
import User from './User';
import { USERS_TABLE } from './User';

export const PRODUCTS_TABLE = 'products';

export interface ProductAttributes {
  id: number;
  unique_id: string;
  name: string;
  image: string | null;
  price: number;
  category_id: number;
  user_id: number;
  created_at: Date;
  updated_at: Date;
}

export type ProductCreationAttributes = Optional<
  ProductAttributes,
  'id' | 'image' | 'created_at' | 'updated_at'
>;

export interface ProductWithCategory extends ProductAttributes {
  category_name: string;
  category_unique_id: string;
  created_by_email?: string;
}

export interface ProductReportRow {
  unique_id: string;
  name: string;
  price: number;
  category_name: string;
  category_unique_id: string;
  image: string | null;
  created_at: Date;
}

class Product extends Model<ProductAttributes, ProductCreationAttributes>
  implements ProductAttributes
{
  declare id: number;
  declare unique_id: string;
  declare name: string;
  declare image: string | null;
  declare price: number;
  declare category_id: number;
  declare user_id: number;
  declare created_at: Date;
  declare updated_at: Date;

  declare category?: Category;
  declare creator?: User;
}

Product.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    unique_id: {
      type: DataTypes.STRING(36),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    image: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    category_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: CATEGORIES_TABLE,
        key: 'id',
      },
      onDelete: 'RESTRICT',
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: USERS_TABLE,
        key: 'id',
      },
      onDelete: 'RESTRICT',
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: PRODUCTS_TABLE,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { name: 'idx_products_category', fields: ['category_id'] },
      { name: 'idx_products_user', fields: ['user_id'] },
      { name: 'idx_products_price', fields: ['price'] },
      { name: 'idx_products_name', fields: ['name'] },
    ],
  }
);

export function buildProductFilterWhere(
  search: string,
  categoryId?: string
): WhereOptions {
  const filters: WhereOptions[] = [];

  if (categoryId) {
    filters.push({ category_id: Number(categoryId) });
  }

  if (search) {
    filters.push({
      [Op.or]: [
        { name: { [Op.like]: `%${search}%` } },
        { '$category.name$': { [Op.like]: `%${search}%` } },
      ],
    });
  }

  if (filters.length === 0) {
    return {};
  }

  if (filters.length === 1) {
    return filters[0];
  }

  return { [Op.and]: filters };
}

export function toProductWithCategory(product: Product): ProductWithCategory {
  const data = product.get({ plain: true });
  const category = product.category;
  const creator = product.creator;

  return {
    ...data,
    price: Number(data.price),
    category_name: category?.name ?? '',
    category_unique_id: category?.unique_id ?? '',
    created_by_email: creator?.email,
  };
}

export function toProductReportRow(product: Product): ProductReportRow {
  const data = product.get({ plain: true });
  const category = product.category as CategoryAttributes | undefined;

  return {
    unique_id: data.unique_id,
    name: data.name,
    price: Number(data.price),
    category_name: category?.name ?? '',
    category_unique_id: category?.unique_id ?? '',
    image: data.image,
    created_at: data.created_at,
  };
}

export default Product;
