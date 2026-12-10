import api from './api';
import { User, UserFilters, UserListResponse } from '@/types';

export interface UserFilters {
  role_id?: string;
  is_active?: boolean;
  clinic_config_id?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface UserListResponse {
  users: User[];
  total: number;
  limit: number;
  offset: number;
}

export const usersService = {
  async list(filters: UserFilters = {}): Promise<UserListResponse> {
    const response = await api.get('/admin/users', { params: filters });
    return response.data;
  },

  async getById(id: string): Promise<User> {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },

  async create(data: any): Promise<User> {
    const response = await api.post('/admin/users', data);
    return response.data;
  },

  async update(id: string, data: any): Promise<User> {
    const response = await api.patch(`/admin/users/${id}`, data);
    return response.data;
  },

  async deactivate(id: string): Promise<void> {
    await api.delete(`/admin/users/${id}`);
  },
};