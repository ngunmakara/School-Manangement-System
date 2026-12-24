import client, { extractApiError } from './client'

export async function fetchAttendance(params = {}) {
  try {
    const response = await client.get('/api/attendance', { params })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function getAttendanceSummary(date) {
  try {
    const response = await client.get('/api/attendance/summary', {
      params: date ? { date } : {},
    })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function createAttendance(payload) {
  try {
    const response = await client.post('/api/attendance', payload)
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function updateAttendance(id, payload) {
  try {
    const response = await client.put(`/api/attendance/${id}`, payload)
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function deleteAttendance(id) {
  try {
    await client.delete(`/api/attendance/${id}`)
    return true
  } catch (error) {
    throw extractApiError(error)
  }
}

function toCount(value) {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0
}

export function mapAttendanceSummary(payload) {
  const record = payload && typeof payload === 'object' ? payload : {}
  const present = toCount(record.present)
  const late = toCount(record.late)
  const absent = toCount(record.absent)
  const excused = toCount(record.excused)

  return {
    date: String(record.date ?? '').slice(0, 10),
    total: present + late + absent + excused,
    present,
    late,
    absent,
    excused,
  }
}

export function mapAttendance(record) {
  if (!record || typeof record !== 'object') return null

  return {
    uid: String(record.id ?? ''),
    studentUid: String(record.studentUid ?? ''),
    studentId: String(record.studentId ?? ''),
    studentName: String(record.studentName ?? ''),
    sectionUid: String(record.sectionUid ?? ''),
    date: String(record.date ?? '').slice(0, 10),
    status: String(record.status ?? 'present').toLowerCase(),
    createdAt: record.createdAt ?? '',
    updatedAt: record.updatedAt ?? '',
  }
}

export function toAttendancePayload(input) {
  return {
    studentUid: Number(input.studentUid),
    sectionUid: String(input.sectionUid ?? '').trim(),
    date: String(input.date ?? '').slice(0, 10),
    status: String(input.status ?? 'present').toLowerCase(),
  }
}
