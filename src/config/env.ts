export const appConfig = {
  appName: import.meta.env.VITE_APP_NAME || 'Unduh Aset',
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1',
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || 'halo@unduhaset.my.id',
} as const;
