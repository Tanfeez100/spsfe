import api, { buildQueryParams, normalizeApiError } from './auth'
import { cachedRequest, getCachedValue, invalidateCachePrefix } from '../utils/apiCache'

const normalizeFiltersInput = (filtersOrClass = {}) => {
  if (typeof filtersOrClass === 'string') {
    return filtersOrClass ? { class: filtersOrClass } : {}
  }
  return filtersOrClass || {}
}

const buildStudentsCacheKey = (prefix, params) => {
  const entries = Object.entries(params || {}).sort(([a], [b]) => a.localeCompare(b))
  return `${prefix}${JSON.stringify(entries)}`
}

export const getCachedAllStudents = (filtersOrClass = {}) => {
  const params = buildQueryParams(normalizeFiltersInput(filtersOrClass))
  return getCachedValue(buildStudentsCacheKey('students:all:', params))
}

export const getAllStudents = async (filtersOrClass = {}, options = {}) => {
  try {
    const params = buildQueryParams(normalizeFiltersInput(filtersOrClass))
    const cacheKey = buildStudentsCacheKey('students:all:', params)
    return await cachedRequest(
      cacheKey,
      async () => {
        const response = await api.get('/api/students/all', { params })
        return response.data
      },
      { ttlMs: 60 * 1000, force: Boolean(options?.force) }
    )
  } catch (error) {
    throw normalizeApiError(error, 'Failed to fetch students')
  }
}

export const getStudents = async (filtersOrClass = {}, options = {}) => {
  try {
    const params = buildQueryParams(normalizeFiltersInput(filtersOrClass))
    const cacheKey = buildStudentsCacheKey('students:list:', params)
    return await cachedRequest(
      cacheKey,
      async () => {
        const response = await api.get('/api/students', { params })
        return response.data
      },
      { ttlMs: 60 * 1000, force: Boolean(options?.force) }
    )
  } catch (error) {
    throw normalizeApiError(error, 'Failed to fetch students')
  }
}

export const addStudent = async (studentData) => {
  try {
    const response = await api.post('/api/students/add', studentData)
    invalidateCachePrefix('students:')
    invalidateCachePrefix('dashboard:')
    return response.data
  } catch (error) {
    throw normalizeApiError(error, 'Failed to add student')
  }
}

export const updateStudent = async (studentId, studentData) => {
  try {
    const response = await api.put(`/api/students/edit/${studentId}`, studentData)
    invalidateCachePrefix('students:')
    invalidateCachePrefix('dashboard:')
    return response.data
  } catch (error) {
    throw normalizeApiError(error, 'Failed to update student')
  }
}

export const leaveStudent = async (studentId, payload = {}) => {
  try {
    const response = await api.patch(`/api/students/${studentId}/leave`, payload)
    invalidateCachePrefix('students:')
    invalidateCachePrefix('dashboard:')
    return response.data
  } catch (error) {
    throw normalizeApiError(error, 'Failed to mark student as leave')
  }
}

export const rejoinStudent = async (studentId, payload) => {
  try {
    const response = await api.patch(`/api/students/${studentId}/rejoin`, payload)
    invalidateCachePrefix('students:')
    invalidateCachePrefix('dashboard:')
    return response.data
  } catch (error) {
    throw normalizeApiError(error, 'Failed to rejoin student')
  }
}

export const deleteStudent = async (studentId) => {
  try {
    const response = await api.delete(`/api/students/${studentId}`)
    invalidateCachePrefix('students:')
    invalidateCachePrefix('dashboard:')
    return response.data
  } catch (error) {
    throw normalizeApiError(error, 'Failed to delete student')
  }
}

export default {
  getStudents,
  getAllStudents,
  addStudent,
  updateStudent,
  leaveStudent,
  rejoinStudent,
  deleteStudent,
}

