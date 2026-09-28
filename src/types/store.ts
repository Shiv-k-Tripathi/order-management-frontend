
export interface Store {
  id: string;
  name: string;
  isActive: boolean;
}

export interface StoresResponse {
  success: boolean;
  data: Store[];
}