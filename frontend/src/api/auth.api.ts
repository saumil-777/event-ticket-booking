import { apiRequest } from './client';
import { LoginResponse, RegisterResponse } from '../types';

export function loginApi(email: string, password: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export function registerApi(
  name: string,
  email: string,
  password: string
): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password })
  });
}
