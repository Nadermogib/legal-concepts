/**
 * @file useReports.js
 * خطافات جلب بيانات تقارير البصمة اليومية والشهرية
 * مع دعم التحديث التلقائي كل دقيقتين والحفاظ على البيانات السابقة بدون وميض
 */

import { useState, useCallback } from 'react'
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { getDailyReport, getMonthlyReport } from '../api/client.js'
import { AUTO_REFRESH_INTERVAL_MS } from '../lib/queryClient.js'

export const REPORTS_KEYS = {
  daily: ['reports', 'daily'],
  monthly: (month) => ['reports', 'monthly', { month }],
}

/**
 * خطاف تقرير البصمة اليومي (يتحدث تلقائياً كل دقيقتين)
 */
export function useDailyReport() {
  const queryClient = useQueryClient()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const query = useQuery({
    queryKey: REPORTS_KEYS.daily,
    queryFn: () => getDailyReport(),
    placeholderData: keepPreviousData,
    refetchInterval: AUTO_REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: true,
  })

  const refresh = useCallback(async () => {
    try {
      setIsRefreshing(true)
      const freshData = await getDailyReport({ refresh: true })
      queryClient.setQueryData(REPORTS_KEYS.daily, freshData)
      return freshData
    } finally {
      setIsRefreshing(false)
    }
  }, [queryClient])

  return {
    ...query,
    refresh,
    isRefreshing,
  }
}

/**
 * خطاف تقرير البصمة الشهري (يتحدث تلقائياً كل دقيقتين)
 * @param {{ month: string }} params
 */
export function useMonthlyReport({ month }) {
  const queryClient = useQueryClient()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const queryKey = REPORTS_KEYS.monthly(month)

  const query = useQuery({
    queryKey,
    queryFn: () => getMonthlyReport({ month }),
    placeholderData: keepPreviousData,
    enabled: Boolean(month),
    refetchInterval: AUTO_REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: true,
  })

  const refresh = useCallback(async () => {
    if (!month) return
    try {
      setIsRefreshing(true)
      const freshData = await getMonthlyReport({ month, refresh: true })
      queryClient.setQueryData(queryKey, freshData)
      return freshData
    } finally {
      setIsRefreshing(false)
    }
  }, [month, queryClient, queryKey])

  return {
    ...query,
    refresh,
    isRefreshing,
  }
}
