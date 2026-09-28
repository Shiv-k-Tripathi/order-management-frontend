import api from "@/src/lib/api";

export interface Store {
  id: string;
  name: string;
  isActive: boolean;
}

export const storeService = {
  async getStores(): Promise<Store[]> {
    const response = await api.get("/stores");
    return response.data.data;
  },

  async createStore(data: {
    name: string;
    isActive?: boolean;
  }): Promise<Store> {
    const response = await api.post("/stores", data);
    return response.data.data;
  },
};