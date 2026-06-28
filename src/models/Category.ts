import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { USERS_TABLE } from './User';
import User from './User';

export const CATEGORIES_TABLE = 'categories';

export interface CategoryAttributes {
  id: number;
  unique_id: string;
  name: string;
  user_id: number;
  created_at: Date;
  updated_at: Date;
}

export type CategoryCreationAttributes = Optional<
  CategoryAttributes,
  'id' | 'created_at' | 'updated_at'
>;

class Category extends Model<CategoryAttributes, CategoryCreationAttributes>
  implements CategoryAttributes
{
  declare id: number;
  declare unique_id: string;
  declare name: string;
  declare user_id: number;
  declare created_at: Date;
  declare updated_at: Date;

  declare creator?: User;
}

Category.init(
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
    tableName: CATEGORIES_TABLE,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [{ name: 'idx_categories_user', fields: ['user_id'] }],
  }
);

export default Category;
