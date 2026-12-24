import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AttendanceView from '../../src/views/AttendanceView.vue'
import {
  createAttendance as createAttendanceApi,
  deleteAttendance as deleteAttendanceApi,
  fetchAttendance,
} from '../../src/api/attendanceService'
import { useAttendanceStore } from '../../src/stores/attendance'
import { useEnrollmentsStore } from '../../src/stores/enrollments'
import { useSectionsStore } from '../../src/stores/sections'
import { useSemestersStore } from '../../src/stores/semesters'
import { useStudentsStore } from '../../src/stores/students'
import { useSubjectsStore } from '../../src/stores/subjects'
import { useToast } from '../../src/composables/useToast'
import { toLocalDateKey } from '../../src/utils/attendance'

vi.mock('../../src/api/attendanceService', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchAttendance: vi.fn(),
    createAttendance: vi.fn(),
    updateAttendance: vi.fn(),
    deleteAttendance: vi.fn(),
  }
})

const componentStubs = {
  PageHeader: {
    props: ['title', 'description', 'eyebrowIcon'],
    template:
      '<header class="stub-page-header" :data-title="title"><slot name="actions" /></header>',
  },
  StatCard: true,
  SearchField: {
    props: ['modelValue', 'label'],
    template:
      '<input type="search" :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  FilterSelect: {
    props: ['modelValue', 'label', 'options'],
    template:
      '<select :aria-label="label" :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option></select>',
  },
  EmptyState: {
    props: ['icon', 'title', 'message'],
    template:
      '<div class="empty-state-stub"><h3>{{ title }}</h3><p>{{ message }}</p><slot /></div>',
  },
  PaginationBar: true,
  ConfirmDialog: {
    props: ['modelValue', 'title', 'message', 'confirmLabel'],
    template:
      '<div v-if="modelValue" class="confirm-dialog-stub"><h2>{{ title }}</h2><button type="button" class="confirm-action" @click="$emit(\'confirm\')">{{ confirmLabel }}</button></div>',
  },
  AttendanceTable: {
    props: ['attendance', 'sortKey', 'sortDir'],
    template:
      '<div class="attendance-table-stub" :data-count="attendance.length" :data-sort-key="sortKey" :data-sort-dir="sortDir"><button type="button" class="sort-date" @click="$emit(\'sort\', \'date\')">Sort by date</button><template v-if="attendance.length"><button type="button" class="edit-row" @click="$emit(\'edit\', attendance[0])">Edit row</button><button type="button" class="delete-row" @click="$emit(\'delete\', attendance[0])">Delete row</button>{{ attendance[0].studentName }} {{ attendance[0].statusLabel }}</template></div>',
  },
  AttendanceFormModal: true,
  AttendanceDetailsModal: true,
}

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

const apiRecords = [
  apiAttendance(),
  apiAttendance({
    id: 11,
    studentUid: '2',
    studentId: 'S1002',
    studentName: 'Grace Hopper',
    date: '2026-03-11',
    status: 'absent',
  }),
]

let pinia

function filterApiRecords(records) {
  return async (params = {}) => {
    const term = String(params.search ?? '')
      .trim()
      .toLowerCase()
    const matches = records.filter((record) => {
      if (params.sectionUid && record.sectionUid !== params.sectionUid) return false
      if (params.date && record.date !== params.date) return false
      if (params.status && record.status !== params.status) return false
      if (
        term &&
        !`${record.studentName} ${record.studentId} ${record.status}`.toLowerCase().includes(term)
      ) {
        return false
      }
      return true
    })
    const size = Number(params.size) || 100
    const page = Number(params.page) || 0

    return {
      content: matches.slice(page * size, page * size + size),
      totalElements: matches.length,
      totalPages: 1,
      size,
      number: page,
    }
  }
}

function seedDirectory({ excludeStudentUid = '' } = {}) {
  const enrollmentsStore = useEnrollmentsStore()
  const sectionsStore = useSectionsStore()
  const subjectsStore = useSubjectsStore()
  const semestersStore = useSemestersStore()
  const studentsStore = useStudentsStore()

  vi.spyOn(enrollmentsStore, 'loadEnrollments').mockImplementation(() => {})
  vi.spyOn(sectionsStore, 'loadSections').mockImplementation(() => {})
  vi.spyOn(subjectsStore, 'loadSubjects').mockImplementation(() => {})
  vi.spyOn(semestersStore, 'loadSemesters').mockImplementation(() => {})
  vi.spyOn(studentsStore, 'loadStudents').mockResolvedValue()

  enrollmentsStore.enrollments = [
    { uid: 'enrollment_1', studentUid: '1', sectionUid: 'section_1', status: 'enrolled' },
    { uid: 'enrollment_2', studentUid: '2', sectionUid: 'section_1', status: 'enrolled' },
    { uid: 'enrollment_3', studentUid: '3', sectionUid: 'section_1', status: 'dropped' },
    { uid: 'enrollment_4', studentUid: '4', sectionUid: 'section_2', status: 'enrolled' },
    { uid: 'enrollment_5', studentUid: '9', sectionUid: 'section_1', status: 'enrolled' },
  ].filter((enrollment) => enrollment.studentUid !== excludeStudentUid)
  sectionsStore.sections = [
    {
      uid: 'section_1',
      code: 'CS101-A',
      subjectUid: 'subject_1',
      teacherUid: 'teacher_1',
      teacherName: 'Grace Hopper',
      semesterUid: 'semester_1',
      room: 'Room 101',
    },
    {
      uid: 'section_2',
      code: 'CS102-A',
      subjectUid: 'subject_1',
      teacherUid: 'teacher_1',
      teacherName: 'Grace Hopper',
      semesterUid: 'semester_1',
      room: 'Room 102',
    },
  ]
  subjectsStore.subjects = [{ uid: 'subject_1', code: 'CS101', name: 'Database Systems' }]
  semestersStore.semesters = [{ uid: 'semester_1', name: 'Fall 2026', academicYear: '2026' }]
  studentsStore.source = 'local'
  studentsStore.students = [
    { uid: '1', studentId: 'S1001', fullName: 'Ada Lovelace' },
    { uid: '2', studentId: 'S1002', fullName: 'Grace Hopper' },
  ]
}

async function mountView({ query = {}, realForm = false } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      {
        path: '/attendance',
        name: 'attendance',
        component: AttendanceView,
        meta: {
          title: 'Attendance',
          group: 'Operations',
          icon: 'bi-clipboard-check',
        },
      },
    ],
  })

  await router.push({ name: 'attendance', query })
  await router.isReady()

  const stubs = { ...componentStubs, teleport: true }
  if (realForm) delete stubs.AttendanceFormModal

  return mount(AttendanceView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router],
      stubs,
    },
  })
}

beforeEach(() => {
  window.localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  fetchAttendance.mockResolvedValue({ content: [] })
  useToast().state.toasts.splice(0)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.body.classList.remove('ch-modal-open')
  window.localStorage.clear()
})

describe('AttendanceView API compatibility', () => {
  it('uses active enrollments for the roster and forwards the selected section and date to the API', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))
    const enrollmentStorageBefore = window.localStorage.getItem('campushub:enrollments:v1')

    const wrapper = await mountView()
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()

    expect(wrapper.text()).toContain(
      '1 active enrollment record for this section could not be matched to a student and was excluded from the roster.',
    )
    expect(wrapper.get('.attendance-table-stub').attributes('data-count')).toBe('1')
    expect(wrapper.get('.attendance-table-stub').text()).toContain('Ada Lovelace')
    expect(fetchAttendance).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      date: '2026-03-10',
      sectionUid: 'section_1',
      sortBy: 'date',
      sortDir: 'desc',
    })
    expect(window.localStorage.getItem('campushub:enrollments:v1')).toBe(enrollmentStorageBefore)

    wrapper.unmount()
  })

  it('filters attendance records by date and status through API queries', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))

    const wrapper = await mountView()
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()

    expect(wrapper.get('.attendance-table-stub').attributes('data-count')).toBe('1')
    expect(wrapper.text()).toContain('Ada Lovelace')

    await wrapper.get('#attendance-date-filter').setValue('2026-03-11')
    await flushPromises()

    expect(wrapper.get('.attendance-table-stub').attributes('data-count')).toBe('1')
    expect(wrapper.text()).toContain('Grace Hopper')

    await wrapper.get('select[aria-label="Status"]').setValue('present')
    await flushPromises()

    expect(fetchAttendance).toHaveBeenLastCalledWith(
      expect.objectContaining({ date: '2026-03-11', status: 'present' }),
    )
    expect(wrapper.text()).toContain('No attendance records for this date')

    wrapper.unmount()
  })

  it('shows filter state for a non-default date sort direction and restores defaults on reset', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))

    const wrapper = await mountView()
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()

    expect(wrapper.get('.attendance-table-stub').attributes('data-sort-dir')).toBe('desc')
    expect(wrapper.text()).toContain('1 attendance records for the selected section and date')
    expect(wrapper.find('button.btn-ch-ghost').exists()).toBe(false)

    await wrapper.get('.sort-date').trigger('click')
    await flushPromises()

    expect(fetchAttendance).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: 'date', sortDir: 'asc' }),
    )
    expect(wrapper.get('.attendance-table-stub').attributes('data-sort-dir')).toBe('asc')
    expect(wrapper.text()).toContain('1 of 1 records match your filters')
    expect(wrapper.get('button.btn-ch-ghost').text()).toContain('Reset filters')

    await wrapper.get('button.btn-ch-ghost').trigger('click')
    await flushPromises()

    expect(wrapper.get('.attendance-table-stub').attributes('data-sort-dir')).toBe('desc')
    expect(wrapper.text()).toContain('1 attendance records for the selected section and date')
    expect(wrapper.find('button.btn-ch-ghost').exists()).toBe(false)

    wrapper.unmount()
  })

  it('offers a retry action that reloads attendance with the active API query', async () => {
    seedDirectory()
    fetchAttendance.mockRejectedValueOnce(
      Object.assign(new Error('Could not reach the CampusHub server.'), { status: 0 }),
    )

    const wrapper = await mountView()
    await flushPromises()

    const alert = wrapper.get('.ch-alert.is-warning')
    expect(alert.text()).toContain('Could not reach the CampusHub server.')
    expect(wrapper.text()).not.toContain('Browser storage could not be read')

    fetchAttendance.mockImplementation(
      filterApiRecords([apiAttendance({ date: toLocalDateKey(new Date()) })]),
    )
    await alert.get('button.api-retry').trigger('click')
    await flushPromises()

    expect(fetchAttendance).toHaveBeenCalledTimes(2)
    expect(fetchAttendance).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      date: toLocalDateKey(new Date()),
      sectionUid: 'section_1',
      sortBy: 'date',
      sortDir: 'desc',
    })
    expect(wrapper.get('.attendance-table-stub').attributes('data-count')).toBe('1')
    expect(useAttendanceStore().loadState).toBe('ready')

    wrapper.unmount()
  })

  it('prevents a duplicate student, section, and date record from the form', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))

    const wrapper = await mountView({ realForm: true })
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()
    await wrapper.get('.stub-page-header button').trigger('click')
    await flushPromises()

    await wrapper.get('#attendance-field-student').setValue('1')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(
      'Attendance for this student, section, and date already exists.',
    )
    expect(createAttendanceApi).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('opens an existing historical record for editing', async () => {
    seedDirectory({ excludeStudentUid: '1' })
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))

    const wrapper = await mountView({ realForm: true })
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()
    await wrapper.get('.edit-row').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Historical record')
    expect(
      wrapper
        .get('#attendance-field-student')
        .findAll('option')
        .map((option) => option.attributes('value')),
    ).toContain('1')

    wrapper.unmount()
  })

  it('deletes an attendance record through the API and reloads the register', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))
    deleteAttendanceApi.mockResolvedValue(true)

    const wrapper = await mountView()
    await wrapper.get('#attendance-date-filter').setValue('2026-03-10')
    await flushPromises()

    await wrapper.get('.delete-row').trigger('click')
    await flushPromises()
    await wrapper.get('.confirm-action').trigger('click')
    await flushPromises()

    expect(deleteAttendanceApi).toHaveBeenCalledWith('10')
    expect(useToast().state.toasts.some((item) => item.title === 'Attendance deleted')).toBe(true)
    expect(fetchAttendance).toHaveBeenCalledTimes(3)

    wrapper.unmount()
  })

  it('opens the add form when the route requests the add action', async () => {
    seedDirectory()
    fetchAttendance.mockImplementation(filterApiRecords(apiRecords))

    const wrapper = await mountView({ query: { action: 'add' } })
    await flushPromises()

    expect(wrapper.find('attendance-form-modal-stub').attributes('modelvalue')).toBe('true')

    wrapper.unmount()
  })
})
