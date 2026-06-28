import sequelize from '../config/database';
import User from './User';
import Category from './Category';
import Product from './Product';

User.hasMany(Category, { foreignKey: 'user_id', as: 'categories' });
Category.belongsTo(User, { foreignKey: 'user_id', as: 'creator' });

User.hasMany(Product, { foreignKey: 'user_id', as: 'products' });
Product.belongsTo(User, { foreignKey: 'user_id', as: 'creator' });

Category.hasMany(Product, { foreignKey: 'category_id' });
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });

export { sequelize, User, Category, Product };
export * from './User';
export * from './Category';
export * from './Product';
export * from './types';
