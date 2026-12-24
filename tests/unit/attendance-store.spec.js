import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createAttendance as createAttendanceApi,
  deleteAttendance as deleteAttendanceApi,
  fetchAttendance,
  getAttendanceSummary,
  mapAttendanceSummary,
  toAttendancePayload,
  updateAttendance as updateAttendanceApi,
} from '../../src/api/attendanceService'
import { useAttendanceStore } from '../../src/stores/attendance'

vi.mock('../../src/api/attendanceService', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchAttendance: vi.fn(),
    getAttendanceSummary: vi.fn(),
    createAttendance: vi.fn(),
    updateAttendance: vi.fn(),
    deleteAttendance: vi.fn(),
  }
})

const sections = [{ uid: 'section_1', code: 'CS101-A' }]
const roster = [
  { uid: '1', fullName: 'Ada Lovelace' },
  { uid: '2', fullName: 'Grace Hopper' },
]

function apiAttendance(overrides = {}) {
  return {
    id: 10,
    studentUid: '1',
    studentId: 'S1001',
    studentName: 'Ada Lovelace',
    sectionUid: 'section_1',
    date: '2026-03-10',
    status: 'present',
    createdAt: '2026-03-10T08:00:00.000Z',
    updatedAt: '2026-03-10T08:00:00.000Z',
    ...overrides,
  }
}

function attendanceInput(overrides = {}) {
  return {
    studentUid: '1',
    sectionUid: 'section_1',
    date: '2026-03-10',
    status: 'present',
    ...overrides,
  }
}

function context(overrides = {}) {
  return { sections, roster, ...overrides }
}

function apiError(message, status = 422, errors = null) {
  return Object.assign(new Error(message), { status, errors })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  fetchAttendance.mockResolvedValue({
    content: [],
    totalElements: 0,
    totalPages: 1,
    size: 100,
    number: 0,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('attendance store API integration', () => {
  it('loads and maps an API page without touching browser storage', async () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    fetchAttendance.mockResolvedValue({
      content: [apiAttendance(), apiAttendance({ id: 11, studentUid: '2', status: 'late' })],
      totalElements: 2,
      totalPages: 1,
      size: 100,
      number: 0,
    })

    const store = useAttendanceStore()
    const result = await store.loadAttendance()

    expect(result).toBe(true)
    expect(fetchAttendance).toHaveBeenCalledWith({ page: 0, size: 100 })
    expect(store.source).toBe('api')
    expect(store.loadState).toBe('ready')
    expect(store.loadError).toBe('')
    expect(store.attendance).toHaveLength(2)
    expect(store.attendance[0]).toMatchObject({
      uid: '10',
      studentUid: '1',
      studentId: 'S1001',
      studentName: 'Ada Lovelace',
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'present',
    })
    expect(setItemSpy).not.toHaveBeenCalled()
  })

  it('normalizes pagination and forwards optional API filters', async () => {
    const store = useAttendanceStore()

    await store.loadAttendance({
      page: -3,
      size: 500,
      date: '2026-03-10',
      sectionUid: 'section_1',
      status: 'late',
      search: 'Ada',
      studentUid: '1',
      sortBy: 'studentName',
      sortDir: 'asc',
    })

    expect(fetchAttendance).toHaveBeenCalledWith({
      page: 0,
      size: 100,
      date: '2026-03-10',
      sectionUid: 'section_1',
      status: 'late',
      search: 'Ada',
      studentUid: '1',
      sortBy: 'studentName',
      sortDir: 'asc',
    })

    await store.loadAttendance({ page: 2.8, size: 25 })

    expect(fetchAttendance).toHaveBeenLastCalledWith({ page: 2, size: 25 })
  })

  it('records API load errors and recovers on a successful retry', async () => {
    fetchAttendance
      .mockRejectedValueOnce(
        apiError(
          'Could not reach the CampusHub server. Check that the backend is running and try again.',
          0,
        ),
      )
      .mockResolvedValueOnce({ content: [apiAttendance()] })

    const store = useAttendanceStore()
    expect(await store.loadAttendance({ date: '2026-03-10' })).toBe(false)
    expect(store.loadState).toBe('error')
    expect(store.loadError).toContain('Could not reach the CampusHub server')
    expect(store.attendance).toEqual([])

    expect(await store.loadAttendance({ date: '2026-03-10' })).toBe(true)
    expect(store.loadState).toBe('ready')
    expect(store.loadError).toBe('')
    expect(store.attendance).toHaveLength(1)
  })

  it('ignores stale responses after invalidation', async () => {
    const store = useAttendanceStore()
    let resolveFirst
    const firstRequest = new Promise((resolve) => {
      resolveFirst = resolve
    })

    fetchAttendance
      .mockReturnValueOnce(firstRequest)
      .mockResolvedValueOnce({ content: [apiAttendance({ id: 11, studentUid: '2' })] })

    const firstLoad = store.loadAttendance({ date: '2026-03-10' })
    store.invalidate()
    expect(await store.loadAttendance({ date: '2026-03-11' })).toBe(true)

    resolveFirst({ content: [apiAttendance()] })
    await firstLoad

    expect(store.attendance.map((record) => record.uid)).toEqual(['11'])
  })

  it('validates creates against the roster, sections, date, and loaded duplicates before calling the API', async () => {
    const store = useAttendanceStore()
    await store.loadAttendance()
    store.attendance = [apiAttendance()]

    const unknownStudent = await store.addAttendance(
      attendanceInput({ studentUid: '9' }),
      context(),
    )
    expect(unknownStudent.ok).toBe(false)
    expect(unknownStudent.errors.studentUid).toBe(
      'Select a student from the current section roster.',
    )

    const unknownSection = await store.addAttendance(
      attendanceInput({ sectionUid: 'section_9' }),
      context(),
    )
    expect(unknownSection.ok).toBe(false)
    expect(unknownSection.errors.sectionUid).toBe('Select an available class section.')

    const invalidDate = await store.addAttendance(
      attendanceInput({ date: '2025-02-29' }),
      context(),
    )
    expect(invalidDate.ok).toBe(false)
    expect(invalidDate.errors.date).toBe('Enter a valid calendar date.')

    const duplicate = await store.addAttendance(attendanceInput(), context())
    expect(duplicate.ok).toBe(false)
    expect(duplicate.errors.form).toBe(
      'Attendance for this student, section, and date already exists.',
    )

    expect(createAttendanceApi).not.toHaveBeenCalled()
  })

  it('sends a numeric studentUid payload to the API and maps the created attendance', async () => {
    createAttendanceApi.mockResolvedValue(apiAttendance({ status: 'late' }))
    const store = useAttendanceStore()

    const result = await store.addAttendance(attendanceInput({ status: 'late' }), context())

    expect(createAttendanceApi).toHaveBeenCalledWith({
      studentUid: 1,
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'late',
    })
    expect(result.ok).toBe(true)
    expect(result.persisted).toBe(true)
    expect(result.attendance).toMatchObject({
      uid: '10',
      studentUid: '1',
      studentId: 'S1001',
      sectionUid: 'section_1',
      status: 'late',
    })
  })

  it('requires an existing loaded record before updating or deleting', async () => {
    const store = useAttendanceStore()

    const missingUpdate = await store.updateAttendance('10', attendanceInput(), context())
    expect(missingUpdate.ok).toBe(false)
    expect(missingUpdate.errors.form).toBe('This attendance record no longer exists.')

    const missingDelete = await store.deleteAttendance('10')
    expect(missingDelete.ok).toBe(false)
    expect(missingDelete.errors.form).toBe('This attendance record no longer exists.')

    expect(updateAttendanceApi).not.toHaveBeenCalled()
    expect(deleteAttendanceApi).not.toHaveBeenCalled()
  })

  it('allows a historical status edit while identity is unchanged and updates via the API', async () => {
    fetchAttendance.mockResolvedValue({ content: [apiAttendance()] })
    updateAttendanceApi.mockResolvedValue(apiAttendance({ status: 'excused' }))
    const store = useAttendanceStore()
    await store.loadAttendance()

    const result = await store.updateAttendance('10', attendanceInput({ status: 'excused' }), {
      sections,
      roster: [],
    })

    expect(updateAttendanceApi).toHaveBeenCalledWith('10', {
      studentUid: 1,
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'excused',
    })
    expect(result.ok).toBe(true)
    expect(result.persisted).toBe(true)
    expect(result.attendance.status).toBe('excused')
  })

  it('validates historical identity changes and duplicate collisions before calling the API', async () => {
    fetchAttendance.mockResolvedValue({
      content: [apiAttendance(), apiAttendance({ id: 11, studentUid: '2', date: '2026-03-11' })],
    })
    const store = useAttendanceStore()
    await store.loadAttendance()

    const changedStudent = await store.updateAttendance(
      '10',
      attendanceInput({ studentUid: '9' }),
      { sections, roster: [] },
    )
    expect(changedStudent.ok).toBe(false)
    expect(changedStudent.errors.studentUid).toBe(
      'Select a student from the current section roster.',
    )

    const changedSection = await store.updateAttendance(
      '10',
      attendanceInput({ sectionUid: 'section_2' }),
      { sections: [...sections, { uid: 'section_2' }], roster: [] },
    )
    expect(changedSection.ok).toBe(false)
    expect(changedSection.errors.studentUid).toBe(
      'Select a student from the current section roster.',
    )

    const changedDate = await store.updateAttendance(
      '10',
      attendanceInput({ date: '2026-03-12' }),
      { sections, roster: [] },
    )
    expect(changedDate.ok).toBe(false)
    expect(changedDate.errors.studentUid).toBe('Select a student from the current section roster.')

    const collision = await store.updateAttendance('11', attendanceInput(), context())
    expect(collision.ok).toBe(false)
    expect(collision.errors.form).toBe(
      'Attendance for this student, section, and date already exists.',
    )

    expect(updateAttendanceApi).not.toHaveBeenCalled()
  })

  it('does not accept a client-supplied historicalIdentityPreserved override', async () => {
    const store = useAttendanceStore()

    const overriddenCreate = await store.addAttendance(attendanceInput({ studentUid: '9' }), {
      ...context(),
      historicalIdentityPreserved: true,
    })
    expect(overriddenCreate.ok).toBe(false)
    expect(overriddenCreate.errors.studentUid).toBe(
      'Select a student from the current section roster.',
    )
    expect(createAttendanceApi).not.toHaveBeenCalled()
  })

  it('sends a delete request to the API and returns the deleted record', async () => {
    fetchAttendance.mockResolvedValue({ content: [apiAttendance()] })
    deleteAttendanceApi.mockResolvedValue(true)
    const store = useAttendanceStore()
    await store.loadAttendance()

    const result = await store.deleteAttendance('10')

    expect(deleteAttendanceApi).toHaveBeenCalledWith('10')
    expect(result.ok).toBe(true)
    expect(result.persisted).toBe(true)
    expect(result.attendance).toMatchObject({ uid: '10', studentUid: '1' })
  })

  it('maps API validation, missing record, and network errors to action failures', async () => {
    fetchAttendance.mockResolvedValue({ content: [apiAttendance()] })
    const store = useAttendanceStore()
    await store.loadAttendance()

    createAttendanceApi.mockRejectedValueOnce(
      apiError('The given data was invalid.', 422, { studentUid: ['Select a valid student.'] }),
    )
    const fieldFailure = await store.addAttendance(
      attendanceInput({ date: '2026-03-12' }),
      context(),
    )
    expect(fieldFailure).toEqual({
      ok: false,
      errors: { studentUid: ['Select a valid student.'] },
    })

    updateAttendanceApi.mockRejectedValueOnce(apiError('Not found.', 404))
    const missingFailure = await store.updateAttendance(
      '10',
      attendanceInput({ status: 'late' }),
      context(),
    )
    expect(missingFailure).toEqual({
      ok: false,
      errors: { form: 'This attendance record no longer exists.' },
    })

    deleteAttendanceApi.mockRejectedValueOnce(apiError('Network down', 0))
    const networkFailure = await store.deleteAttendance('10')
    expect(networkFailure.errors.form).toContain('Could not reach the CampusHub server')
  })

  it('rejects an unexpected API response without reporting success', async () => {
    createAttendanceApi.mockResolvedValue(null)
    const store = useAttendanceStore()

    const result = await store.addAttendance(attendanceInput(), context())

    expect(result).toEqual({
      ok: false,
      errors: { form: 'The server returned an unexpected attendance record.' },
    })
  })

  it('converts attendance payloads and maps summary counts from the API', async () => {
    expect(
      toAttendancePayload({
        studentUid: '42',
        sectionUid: '  section_1  ',
        date: '2026-03-10T00:00:00Z',
        status: 'LATE',
      }),
    ).toEqual({
      studentUid: 42,
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'late',
    })

    getAttendanceSummary.mockResolvedValue({
      date: '2026-03-10',
      present: 3,
      late: 1,
      absent: 2,
      excused: 1,
    })

    expect(mapAttendanceSummary(await getAttendanceSummary('2026-03-10'))).toEqual({
      date: '2026-03-10',
      total: 7,
      present: 3,
      late: 1,
      absent: 2,
      excused: 1,
    })
  })
})
