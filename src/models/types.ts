export type { UserAttributes, UserPublic } from './User';
export type { CategoryAttributes } from './Category';
export type { ProductAttributes, ProductWithCategory } from './Product';

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
