import axios from 'axios';

import { BUSINESS_API_BASE_URL } from './apiConfig';

export const apiClient = axios.create({
  baseURL: BUSINESS_API_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

export default apiClient;
