
export interface Product {
  id: string;
  name: string;
  price: number;
  description?: string;
  image?: string;
  stock: number;
  storeId: string;
  isActive: boolean;
}

export interface ProductsResponse {
  success: boolean;
  data: Product[];
}