import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  createAttendance as createAttendanceApi,
  deleteAttendance as deleteAttendanceApi,
  fetchAttendance,
  mapAttendance,
  toAttendancePayload,
  updateAttendance as updateAttendanceApi,
} from '../api/attendanceService'
import { sanitizeAttendanceInput, validateAttendanceRecord } from '../utils/attendance'

const NETWORK_ERROR = 'Could not reach the CampusHub server. Check that the backend is running and try again.'
const MAX_PAGE_SIZE = 100

function normalizeQuery(query = {}) {
  const page = Number(query.page)
  const size = Number(query.size)
  return {
    page: Number.isFinite(page) && page >= 0 ? Math.floor(page) : 0,
    size: Number.isFinite(size) && size > 0 ? Math.min(MAX_PAGE_SIZE, Math.floor(size)) : MAX_PAGE_SIZE,
  }
}

export const useAttendanceStore = defineStore('attendance', () => {
  const attendance = ref([])
  const loadState = ref('idle')
  const loadError = ref('')
  const source = ref('api')
  let loadSequence = 0

  function invalidate() {
    loadSequence += 1
  }

  async function loadAttendance(query = {}) {
    const requestId = ++loadSequence
    const normalized = normalizeQuery(query)
    loadState.value = 'loading'
    loadError.value = ''

    try {
      const params = {
        page: normalized.page,
        size: normalized.size,
      }
      if (query.date) params.date = query.date
      if (query.sectionUid) params.sectionUid = query.sectionUid
      if (query.status) params.status = query.status
      if (query.search) params.search = query.search
      if (query.studentUid) params.studentUid = query.studentUid
      if (query.sortBy) params.sortBy = query.sortBy
      if (query.sortDir) params.sortDir = query.sortDir

      const page = await fetchAttendance(params)
      if (requestId !== loadSequence) return false

      attendance.value = (Array.isArray(page?.content) ? page.content : []).map(mapAttendance).filter(Boolean)
      loadState.value = 'ready'
      return true
    } catch (error) {
      if (requestId !== loadSequence) return false
      loadState.value = 'error'
      loadError.value = error?.message || NETWORK_ERROR
      return false
    }
  }

  function toActionFailure(error) {
    if (!error || error.status === 0) {
      return { ok: false, errors: { form: NETWORK_ERROR } }
    }
    if (error.status === 404) {
      return { ok: false, errors: { form: 'This attendance record no longer exists.' } }
    }
    const fieldErrors = error.errors && Object.keys(error.errors).length ? error.errors : null
    return { ok: false, errors: fieldErrors || { form: error.message || NETWORK_ERROR } }
  }

  async function addAttendance(input, context = {}) {
    const values = sanitizeAttendanceInput(input)
    const errors = validateAttendanceRecord(input, attendance.value, {
      sections: context.sections ?? [],
      roster: context.roster ?? [],
    })
    if (Object.keys(errors).length) return { ok: false, errors }

    try {
      const created = await createAttendanceApi(toAttendancePayload(values))
      const record = mapAttendance(created)
      if (!record) return { ok: false, errors: { form: 'The server returned an unexpected attendance record.' } }
      return { ok: true, attendance: record, persisted: true }
    } catch (error) {
      return toActionFailure(error)
    }
  }

  async function updateAttendance(uid, input, context = {}) {
    const existing = attendance.value.find((record) => record.uid === String(uid))
    if (!existing) return { ok: false, errors: { form: 'This attendance record no longer exists.' } }

    const values = sanitizeAttendanceInput(input)
    const errors = validateAttendanceRecord(input, attendance.value, {
      sections: context.sections ?? [],
      roster: context.roster ?? [],
      editingUid: String(uid),
      historicalIdentityPreserved:
        existing.studentUid === values.studentUid &&
        existing.sectionUid === values.sectionUid &&
        existing.date === values.date,
    })
    if (Object.keys(errors).length) return { ok: false, errors }

    try {
      const updated = await updateAttendanceApi(uid, toAttendancePayload(values))
      const record = mapAttendance(updated)
      if (!record) return { ok: false, errors: { form: 'The server returned an unexpected attendance record.' } }
      return { ok: true, attendance: record, persisted: true }
    } catch (error) {
      return toActionFailure(error)
    }
  }

  async function deleteAttendance(uid) {
    const existing = attendance.value.find((record) => record.uid === String(uid))
    if (!existing) return { ok: false, errors: { form: 'This attendance record no longer exists.' } }

    try {
      await deleteAttendanceApi(uid)
      return { ok: true, attendance: existing, persisted: true }
    } catch (error) {
      return toActionFailure(error)
    }
  }

  return {
    attendance,
    loadState,
    loadError,
    source,
    invalidate,
    loadAttendance,
    addAttendance,
    updateAttendance,
    deleteAttendance,
  }
})
