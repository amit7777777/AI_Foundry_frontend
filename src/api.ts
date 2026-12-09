export interface HealthResponse {
  status: 'ok'
  foundry_configured: boolean
  vision_ocr_configured: boolean
  face_attendance_configured: boolean
}

export interface PlateReadResponse {
  plate_text: string | null
  partial_plate_text: string | null
  confidence: number | null
  image_description: string
  notes: string | null
  manual_review_required: true
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatResponse {
  reply: string
}

export interface RegistrationCheck {
  status: 'match' | 'review' | 'no_match'
  format: 'state_rto' | 'bharat_series' | 'special_or_legacy' | 'unrecognized'
  normalized_text: string | null
  message: string
}

export interface VisionOCRTextLine {
  text: string
  confidence: number | null
  registration_check: RegistrationCheck
}

export interface VisionOCRResponse {
  lines: VisionOCRTextLine[]
  recognized_text: string
}

export interface AttendancePerson {
  person_id: string
  participant_id: string
  name: string
}

export interface AttendanceRecord {
  participant_id: string
  name: string
  date: string
  checked_in_at: string
  checked_out_at: string | null
  method: 'face' | 'manual'
  checked_out_method: 'face' | 'manual' | null
}

export interface AttendanceCheckInResponse {
  status:
    | 'marked'
    | 'already_marked'
    | 'checked_in'
    | 'checked_out'
    | 'no_face'
    | 'multiple_faces'
    | 'no_match'
    | 'roster_not_ready'
  person: AttendancePerson | null
  similarity: number | null
  checked_in_at: string | null
  checked_out_at: string | null
  message: string
}

export interface AttendanceEnrollmentResponse {
  person: AttendancePerson
  training_status: string
  message: string
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok' &&
    'foundry_configured' in value &&
    typeof value.foundry_configured === 'boolean' &&
    'vision_ocr_configured' in value &&
    typeof value.vision_ocr_configured === 'boolean' &&
    'face_attendance_configured' in value &&
    typeof value.face_attendance_configured === 'boolean'
  )
}

function isVisionOCRTextLine(value: unknown): value is VisionOCRTextLine {
  return (
    typeof value === 'object' &&
    value !== null &&
    'text' in value &&
    typeof value.text === 'string' &&
    'confidence' in value &&
    (typeof value.confidence === 'number' || value.confidence === null) &&
    'registration_check' in value &&
    isRegistrationCheck(value.registration_check)
  )
}

function isRegistrationCheck(value: unknown): value is RegistrationCheck {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    (value.status === 'match' ||
      value.status === 'review' ||
      value.status === 'no_match') &&
    'format' in value &&
    (value.format === 'state_rto' ||
      value.format === 'bharat_series' ||
      value.format === 'special_or_legacy' ||
      value.format === 'unrecognized') &&
    'normalized_text' in value &&
    (typeof value.normalized_text === 'string' || value.normalized_text === null) &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

function isVisionOCRResponse(value: unknown): value is VisionOCRResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'recognized_text' in value &&
    typeof value.recognized_text === 'string' &&
    'lines' in value &&
    Array.isArray(value.lines) &&
    value.lines.every(isVisionOCRTextLine)
  )
}

function isPlateReadResponse(value: unknown): value is PlateReadResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'plate_text' in value &&
    (typeof value.plate_text === 'string' || value.plate_text === null) &&
    'partial_plate_text' in value &&
    (typeof value.partial_plate_text === 'string' ||
      value.partial_plate_text === null) &&
    'confidence' in value &&
    (typeof value.confidence === 'number' || value.confidence === null) &&
    'image_description' in value &&
    typeof value.image_description === 'string' &&
    'notes' in value &&
    (typeof value.notes === 'string' || value.notes === null) &&
    'manual_review_required' in value &&
    value.manual_review_required === true
  )
}

function isChatResponse(value: unknown): value is ChatResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'reply' in value &&
    typeof value.reply === 'string' &&
    value.reply.trim().length > 0
  )
}

function isAttendancePerson(value: unknown): value is AttendancePerson {
  return (
    typeof value === 'object' &&
    value !== null &&
    'person_id' in value &&
    typeof value.person_id === 'string' &&
    'participant_id' in value &&
    typeof value.participant_id === 'string' &&
    'name' in value &&
    typeof value.name === 'string'
  )
}

function isAttendanceRecord(value: unknown): value is AttendanceRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    'participant_id' in value &&
    typeof value.participant_id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'date' in value &&
    typeof value.date === 'string' &&
    'checked_in_at' in value &&
    typeof value.checked_in_at === 'string' &&
    'checked_out_at' in value &&
    (typeof value.checked_out_at === 'string' || value.checked_out_at === null) &&
    'method' in value &&
    (value.method === 'face' || value.method === 'manual') &&
    'checked_out_method' in value &&
    (value.checked_out_method === 'face' ||
      value.checked_out_method === 'manual' ||
      value.checked_out_method === null)
  )
}

function isAttendanceCheckInResponse(
  value: unknown,
): value is AttendanceCheckInResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    (value.status === 'marked' ||
      value.status === 'already_marked' ||
    value.status === 'checked_in' ||
    value.status === 'checked_out' ||
      value.status === 'no_face' ||
      value.status === 'multiple_faces' ||
      value.status === 'no_match' ||
      value.status === 'roster_not_ready') &&
    'person' in value &&
    (value.person === null || isAttendancePerson(value.person)) &&
    'similarity' in value &&
    (typeof value.similarity === 'number' || value.similarity === null) &&
    'checked_in_at' in value &&
    (typeof value.checked_in_at === 'string' || value.checked_in_at === null) &&
    'checked_out_at' in value &&
    (typeof value.checked_out_at === 'string' || value.checked_out_at === null) &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

async function getErrorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json()
  if (
    typeof body === 'object' &&
    body !== null &&
    'detail' in body &&
    typeof body.detail === 'string'
  ) {
    return body.detail
  }
  return `Request failed with status ${response.status}.`
}

export async function sendChat(
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
    signal,
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }

  const body: unknown = await response.json()
  if (!isChatResponse(body)) {
    throw new Error('Backend returned an invalid chat response.')
  }
  return body
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health')
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }

  const body: unknown = await response.json()
  if (!isHealthResponse(body)) {
    throw new Error('Backend returned an invalid health response.')
  }
  return body
}

export async function readPlate(
  frame: Blob,
  signal: AbortSignal,
): Promise<PlateReadResponse> {
  const form = new FormData()
  form.append('image', frame, 'camera-frame.jpg')

  const response = await fetch('/api/plates/read', {
    method: 'POST',
    body: form,
    signal,
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }

  const body: unknown = await response.json()
  if (!isPlateReadResponse(body)) {
    throw new Error('Backend returned an invalid plate-reading response.')
  }
  return body
}

export async function readTextWithAzureVision(
  frame: Blob,
  signal?: AbortSignal,
): Promise<VisionOCRResponse> {
  const form = new FormData()
  form.append('image', frame, 'camera-frame.jpg')

  const response = await fetch('/api/vision/ocr', {
    method: 'POST',
    body: form,
    signal,
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }

  const body: unknown = await response.json()
  if (!isVisionOCRResponse(body)) {
    throw new Error('Backend returned an invalid OCR response.')
  }
  return body
}

export async function getAttendancePeople(
  adminToken: string,
): Promise<AttendancePerson[]> {
  const response = await fetch('/api/attendance/people', {
    headers: { 'X-Attendance-Admin-Token': adminToken },
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('people' in body) ||
    !Array.isArray(body.people) ||
    !body.people.every(isAttendancePerson)
  ) {
    throw new Error('Backend returned an invalid attendance roster.')
  }
  return body.people
}

export async function enrollAttendancePerson(
  frame: Blob,
  name: string,
  participantId: string,
  adminToken: string,
): Promise<AttendanceEnrollmentResponse> {
  const form = new FormData()
  form.append('image', frame, 'attendance-enrollment.jpg')
  form.append('name', name)
  form.append('participant_id', participantId)
  form.append('consent_confirmed', 'true')

  const response = await fetch('/api/attendance/enroll', {
    method: 'POST',
    headers: { 'X-Attendance-Admin-Token': adminToken },
    body: form,
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (typeof body !== 'object' || body === null) {
    throw new Error('Backend returned an invalid enrollment response.')
  }
  const person = 'person' in body ? body.person : undefined
  const trainingStatus =
    'training_status' in body ? body.training_status : undefined
  const message = 'message' in body ? body.message : undefined
  if (
    !isAttendancePerson(person) ||
    typeof trainingStatus !== 'string' ||
    typeof message !== 'string'
  ) {
    throw new Error('Backend returned an invalid enrollment response.')
  }
  return {
    person,
    training_status: trainingStatus,
    message,
  }
}

export async function checkInWithFace(
  frame: Blob,
  adminToken: string,
  signal?: AbortSignal,
): Promise<AttendanceCheckInResponse> {
  const form = new FormData()
  form.append('image', frame, 'attendance-frame.jpg')

  const response = await fetch('/api/attendance/check-in', {
    method: 'POST',
    headers: { 'X-Attendance-Admin-Token': adminToken },
    body: form,
    signal,
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (!isAttendanceCheckInResponse(body)) {
    throw new Error('Backend returned an invalid attendance response.')
  }
  return body
}

export async function manualAttendanceCheckIn(
  personId: string,
  adminToken: string,
): Promise<AttendanceCheckInResponse> {
  const response = await fetch('/api/attendance/manual-check-in', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Attendance-Admin-Token': adminToken,
    },
    body: JSON.stringify({ person_id: personId }),
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (!isAttendanceCheckInResponse(body)) {
    throw new Error('Backend returned an invalid attendance response.')
  }
  return body
}

export async function getTodayAttendance(
  adminToken: string,
): Promise<AttendanceRecord[]> {
  const response = await fetch('/api/attendance/today', {
    headers: { 'X-Attendance-Admin-Token': adminToken },
  })
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('records' in body) ||
    !Array.isArray(body.records) ||
    !body.records.every(isAttendanceRecord)
  ) {
    throw new Error('Backend returned invalid attendance records.')
  }
  return body.records
}

export async function deleteAttendancePerson(
  personId: string,
  adminToken: string,
): Promise<number> {
  const response = await fetch(
    `/api/attendance/people/${encodeURIComponent(personId)}`,
    {
      method: 'DELETE',
      headers: { 'X-Attendance-Admin-Token': adminToken },
    },
  )
  if (!response.ok) {
    throw new Error(await getErrorMessage(response))
  }
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('deleted' in body) ||
    body.deleted !== true ||
    !('attendance_records_removed' in body) ||
    typeof body.attendance_records_removed !== 'number'
  ) {
    throw new Error('Backend returned an invalid delete response.')
  }
  return body.attendance_records_removed
}
