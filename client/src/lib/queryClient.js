/**
 * @file queryClient.js
 * تهيئة QueryClient بالافتراضيات المعتمدة وثابت التحديث التلقائي (كل دقيقتين)
 */

import { QueryClient } from '@tanstack/react-query'

/** فترة التحديث التلقائي المعتمدة للموقع بالكامل: دقيقتان (120,000 مللي ثانية) */
export const AUTO_REFRESH_INTERVAL_MS = 2 * 60 * 1000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // دقيقة واحدة
      refetchOnWindowFocus: false, // لا إعادة جلب مزعجة عند تبديل النوافذ
      refetchOnReconnect: true, // إعادة الجلب تلقائياً عند عودة الاتصال
      retry: 1, // محاولة إعادة واحدة فقط عند الفشل
    },
  },
})

export default queryClient
