import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AttendanceFormModal from '../../src/components/attendance/AttendanceFormModal.vue'
import {
  createAttendance as createAttendanceApi,
  fetchAttendance,
  updateAttendance as updateAttendanceApi,
} from '../../src/api/attendanceService'
import { useAttendanceStore } from '../../src/stores/attendance'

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

const students = [
  { uid: '1', studentId: 'S1001', fullName: 'Ada Lovelace' },
  { uid: '2', studentId: 'S1002', fullName: 'Grace Hopper' },
]
const sections = [{ uid: 'section_1', code: 'CS101-A' }]
const enrollments = [
  { studentUid: '1', sectionUid: 'section_1', status: 'enrolled' },
  { studentUid: '2', sectionUid: 'section_1', status: 'enrolled' },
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

let pinia

async function seedAttendance(records = [apiAttendance()]) {
  fetchAttendance.mockResolvedValue({ content: records })
  const store = useAttendanceStore()
  await store.loadAttendance()
  return store
}

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  fetchAttendance.mockResolvedValue({ content: [] })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.body.classList.remove('ch-modal-open')
})

async function openForm(props = {}) {
  const wrapper = mount(AttendanceFormModal, {
    attachTo: document.body,
    props: {
      modelValue: false,
      students,
      sections,
      enrollments,
      defaultDate: '2026-03-10',
      defaultSectionUid: 'section_1',
      ...props,
    },
    global: {
      plugins: [pinia],
      stubs: { teleport: true },
    },
  })

  await wrapper.setProps({ modelValue: true })
  await flushPromises()

  return wrapper
}

describe('AttendanceFormModal', () => {
  it('validates that an enrolled student is selected', async () => {
    const wrapper = await openForm()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Select a student.')
    expect(createAttendanceApi).not.toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toBeUndefined()

    wrapper.unmount()
  })

  it('saves a valid attendance record to the API and emits the mapped result', async () => {
    createAttendanceApi.mockResolvedValue(apiAttendance({ status: 'late' }))
    const wrapper = await openForm()

    await wrapper.get('#attendance-field-student').setValue('1')
    await wrapper.get('#attendance-field-status').setValue('late')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createAttendanceApi).toHaveBeenCalledWith({
      studentUid: 1,
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'late',
    })
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('saved')[0][0]).toMatchObject({
      mode: 'add',
      persisted: true,
      attendance: {
        uid: '10',
        studentUid: '1',
        sectionUid: 'section_1',
        date: '2026-03-10',
        status: 'late',
      },
    })
    expect(wrapper.text()).toContain('Attendance records are saved to the CampusHub server.')

    wrapper.unmount()
  })

  it('shows duplicate and unresolved-student guidance without calling the API', async () => {
    await seedAttendance()

    const wrapper = await openForm({
      enrollments: [
        ...enrollments,
        { studentUid: '9', sectionUid: 'section_1', status: 'enrolled' },
      ],
    })

    expect(wrapper.text()).toContain(
      '1 enrollment record for this section could not be matched to a student and was excluded.',
    )

    await wrapper.get('#attendance-field-student').setValue('1')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(
      'Attendance for this student, section, and date already exists.',
    )
    expect(createAttendanceApi).not.toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toBeUndefined()

    wrapper.unmount()
  })

  it('shows a server API note instead of legacy browser storage guidance', async () => {
    const wrapper = await openForm()

    expect(wrapper.text()).toContain('Attendance records are saved to the CampusHub server.')
    expect(wrapper.text()).not.toContain('localStorage')

    wrapper.unmount()
  })

  it('shows a historical edit-only option and saves a status edit via the API', async () => {
    await seedAttendance()
    updateAttendanceApi.mockResolvedValue(apiAttendance({ status: 'late' }))

    const wrapper = await openForm({
      attendance: {
        ...useAttendanceStore().attendance[0],
        studentName: 'Ada Lovelace',
        studentId: 'S1001',
      },
      enrollments: enrollments.filter((enrollment) => enrollment.studentUid !== '1'),
    })

    expect(wrapper.text()).toContain('Historical record')
    const studentSelect = wrapper.get('#attendance-field-student')
    expect(studentSelect.findAll('option').map((option) => option.attributes('value'))).toContain(
      '1',
    )
    expect(studentSelect.findAll('option').map((option) => option.text())).toEqual([
      'Select an enrolled student',
      expect.stringContaining('historical (no longer actively enrolled)'),
      'Grace Hopper · S1002',
    ])

    await wrapper.get('#attendance-field-status').setValue('late')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(updateAttendanceApi).toHaveBeenCalledWith('10', {
      studentUid: 1,
      sectionUid: 'section_1',
      date: '2026-03-10',
      status: 'late',
    })
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('saved')[0][0]).toMatchObject({
      mode: 'edit',
      attendance: {
        uid: '10',
        studentUid: '1',
        sectionUid: 'section_1',
        date: '2026-03-10',
        status: 'late',
      },
    })

    wrapper.unmount()
  })

  it('does not expose historical students when creating a new record', async () => {
    const wrapper = await openForm({
      enrollments: enrollments.filter((enrollment) => enrollment.studentUid !== '1'),
    })

    expect(wrapper.text()).not.toContain('Historical record')
    expect(
      wrapper
        .get('#attendance-field-student')
        .findAll('option')
        .map((option) => option.text()),
    ).toEqual(['Select an enrolled student', 'Grace Hopper · S1002'])

    wrapper.unmount()
  })

  it('removes the historical option when the edit identity changes', async () => {
    await seedAttendance()

    const wrapper = await openForm({
      attendance: {
        ...useAttendanceStore().attendance[0],
        studentName: 'Ada Lovelace',
        studentId: 'S1001',
      },
      enrollments: enrollments.filter((enrollment) => enrollment.studentUid !== '1'),
    })

    await wrapper.get('#attendance-field-date').setValue('2026-03-11')
    await flushPromises()

    expect(wrapper.get('#attendance-field-student').element.value).toBe('')
    expect(wrapper.text()).not.toContain('Historical record')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Select a student.')
    expect(updateAttendanceApi).not.toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toBeUndefined()

    wrapper.unmount()
  })

  it('displays API validation errors returned when saving', async () => {
    createAttendanceApi.mockRejectedValue(
      Object.assign(new Error('The given data was invalid.'), {
        status: 422,
        errors: { studentUid: ['Select a valid student.'] },
      }),
    )
    const wrapper = await openForm()

    await wrapper.get('#attendance-field-student').setValue('1')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Select a valid student.')
    expect(wrapper.emitted('saved')).toBeUndefined()

    wrapper.unmount()
  })
})
