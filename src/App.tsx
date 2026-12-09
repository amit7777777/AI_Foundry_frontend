import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import {
  checkInWithFace,
  deleteAttendancePerson,
  enrollAttendancePerson,
  getHealth,
  getAttendancePeople,
  getTodayAttendance,
  manualAttendanceCheckIn,
  readPlate,
  readTextWithAzureVision,
  sendChat,
  type AttendanceCheckInResponse,
  type AttendancePerson,
  type AttendanceRecord,
  type ChatMessage,
  type HealthResponse,
  type PlateReadResponse,
  type RegistrationCheck,
  type VisionOCRResponse,
} from './api'
import './App.css'

const SCAN_INTERVAL_MS = 5_000
const ATTENDANCE_SCAN_INTERVAL_MS = 5_000
type Page = 'reader' | 'chat' | 'attendance'

function registrationFormatLabel(format: RegistrationCheck['format']): string {
  switch (format) {
    case 'state_rto':
      return 'State/RTO'
    case 'bharat_series':
      return 'Bharat Series (BH)'
    case 'special_or_legacy':
      return 'Special/legacy'
    case 'unrecognized':
      return 'Unrecognized'
  }
}

type BackendState =
  | { status: 'checking' }
  | { status: 'online'; health: HealthResponse }
  | { status: 'offline'; message: string }

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}

function captureVideoFrame(video: HTMLVideoElement): Promise<Blob> {
  if (
    video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return Promise.reject(new Error('The camera has not produced a usable frame yet.'))
  }

  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const context = canvas.getContext('2d')
  if (!context) {
    return Promise.reject(new Error('Could not access the frame capture canvas.'))
  }
  context.drawImage(video, 0, 0, canvas.width, canvas.height)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Could not capture a camera frame.'))
        }
      },
      'image/jpeg',
      0.9,
    )
  })
}

function ChatPage({ configured }: { configured: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [connectionVerified, setConnectionVerified] = useState(false)

  const submitMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || pending || !configured) {
      return
    }

    const userMessage: ChatMessage = { role: 'user', content }
    const conversation = [...messages, userMessage].slice(-20)
    setMessages(conversation)
    setDraft('')
    setPending(true)
    setErrorMessage(null)
    setConnectionVerified(false)
    try {
      const response = await sendChat(conversation)
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.reply,
      }
      const completedConversation = [...conversation, assistantMessage].slice(-20)
      setMessages(completedConversation)
      setConnectionVerified(true)
    } catch (error) {
      setErrorMessage(messageFromError(error))
      setConnectionVerified(false)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">FOUNDRY CONNECTION TEST</p>
          <h1>Model chat</h1>
          <p className="heading-copy">
            Send a prompt through the backend to verify your deployment,
            endpoint, and credentials.
          </p>
        </div>
        <span className={`connection-result ${connectionVerified ? 'verified' : ''}`}>
          <span className="status-dot" />
          {connectionVerified ? 'Live model reply received' : 'Not yet verified'}
        </span>
      </section>

      <section className="chat-panel panel">
        <div className="chat-panel-heading">
          <div>
            <p className="eyebrow">AZURE AI FOUNDRY</p>
            <h2>Connection check</h2>
          </div>
          <span className={`chat-config-state ${configured ? 'configured' : ''}`}>
            <span className="status-dot" />
            {configured ? 'Configuration found' : 'Not configured'}
          </span>
        </div>

        <div className="chat-thread" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <span className="chat-welcome-mark" aria-hidden="true">✦</span>
              <strong>Test your Foundry model</strong>
              <p>
                Try “Reply with: Foundry connection works.” A successful reply
                confirms this request reached the configured model deployment.
              </p>
            </div>
          ) : (
            messages.map((message, index) => (
              <article
                className={`chat-message ${message.role}`}
                key={`${index}-${message.role}`}
              >
                <span className="chat-message-role">
                  {message.role === 'user' ? 'You' : 'Foundry model'}
                </span>
                <p>{message.content}</p>
              </article>
            ))
          )}
          {pending && (
            <div className="chat-pending" role="status">
              <span className="status-dot" />
              Waiting for the model response…
            </div>
          )}
          {errorMessage && (
            <div className="chat-error" role="alert">
              <strong>Request failed</strong>
              <span>{errorMessage}</span>
              <span>
                Check the backend endpoint, key, deployment name, and model
                availability in <code>backend\.env</code>, then restart the
                backend.
              </span>
            </div>
          )}
        </div>

        {!configured && (
          <div className="chat-setup-note">
            Add the deployed model’s endpoint, key, and exact deployment name to
            <code>backend\.env</code>, then restart FastAPI to enable chat.
          </div>
        )}

        <form className="chat-composer" onSubmit={(event) => void submitMessage(event)}>
          <label className="visually-hidden" htmlFor="chat-prompt">
            Message the Foundry model
          </label>
          <textarea
            id="chat-prompt"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Type a message to test the deployment…"
            maxLength={4000}
            rows={3}
            disabled={!configured || pending}
          />
          <div className="chat-composer-footer">
            <span>Messages are held in this browser session only.</span>
            <button
              className="button button-primary"
              type="submit"
              disabled={!configured || pending || !draft.trim()}
            >
              {pending ? 'Sending…' : 'Send message'}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>
      </section>
      <p className="chat-privacy-note">
        Avoid entering secrets or personal information. Prompts are sent to the
        configured model and are not saved by this app.
      </p>
    </>
  )
}

function AttendancePage({ configured }: { configured: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [adminToken, setAdminToken] = useState('')
  const [cameraActive, setCameraActive] = useState(false)
  const [monitoring, setMonitoring] = useState(false)
  const [authorizedMonitoring, setAuthorizedMonitoring] = useState(false)
  const [enrollmentConsent, setEnrollmentConsent] = useState(false)
  const [name, setName] = useState('')
  const [participantId, setParticipantId] = useState('')
  const [people, setPeople] = useState<AttendancePerson[]>([])
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [selectedPersonId, setSelectedPersonId] = useState('')
  const [lastCheckIn, setLastCheckIn] =
    useState<AttendanceCheckInResponse | null>(null)
  const [statusMessage, setStatusMessage] = useState(
    'Attendance monitoring is stopped.',
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const refreshData = useCallback(async (announce = true) => {
    if (!configured) {
      setErrorMessage('Configure local ArcFace and the attendance admin token first.')
      return
    }
    if (!adminToken.trim()) {
      setErrorMessage('Enter the attendance admin token to load the roster.')
      return
    }
    try {
      const [roster, today] = await Promise.all([
        getAttendancePeople(adminToken),
        getTodayAttendance(adminToken),
      ])
      setPeople(roster)
      setRecords(today)
      setSelectedPersonId((current) =>
        roster.some((person) => person.person_id === current) ? current : '',
      )
      setErrorMessage(null)
      if (announce) {
        setStatusMessage(`Loaded ${roster.length} enrolled person(s).`)
      }
    } catch (error) {
      setErrorMessage(messageFromError(error))
    }
  }, [adminToken, configured])

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    [],
  )

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('Camera access requires localhost or a secure HTTPS site.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          height: { ideal: 720 },
          width: { ideal: 1280 },
        },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
      setErrorMessage(null)
      setStatusMessage('Camera ready. Confirm authorization before monitoring.')
    } catch (error) {
      setErrorMessage(`Could not start camera: ${messageFromError(error)}`)
    }
  }

  const stopCamera = () => {
    setMonitoring(false)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setAuthorizedMonitoring(false)
    setStatusMessage('Camera stopped.')
  }

  const enrollPerson = async () => {
    const video = videoRef.current
    if (
      !configured ||
      !adminToken.trim() ||
      !cameraActive ||
      !video ||
      !authorizedMonitoring ||
      !enrollmentConsent ||
      !name.trim() ||
      !participantId.trim() ||
      pending ||
      monitoring
    ) {
      return
    }

    setPending(true)
    setErrorMessage(null)
    try {
      const frame = await captureVideoFrame(video)
      const result = await enrollAttendancePerson(
        frame,
        name.trim(),
        participantId.trim(),
        adminToken,
      )
      setStatusMessage(result.message)
      setName('')
      setParticipantId('')
      setEnrollmentConsent(false)
      await refreshData(false)
      setStatusMessage(result.message)
    } catch (error) {
      setErrorMessage(messageFromError(error))
    } finally {
      setPending(false)
    }
  }

  const markManually = async () => {
    if (!configured || !adminToken.trim() || !selectedPersonId || pending) {
      return
    }
    setPending(true)
    setErrorMessage(null)
    try {
      const result = await manualAttendanceCheckIn(selectedPersonId, adminToken)
      setLastCheckIn(result)
      setStatusMessage(result.message)
      await refreshData(false)
      setStatusMessage(result.message)
    } catch (error) {
      setErrorMessage(messageFromError(error))
    } finally {
      setPending(false)
    }
  }

  const removePerson = async (person: AttendancePerson) => {
    if (
      !configured ||
      !adminToken.trim() ||
      !window.confirm(
        `Remove ${person.name} from the local face roster and delete their attendance history?`,
      )
    ) {
      return
    }
    setPending(true)
    setErrorMessage(null)
    try {
      const removed = await deleteAttendancePerson(person.person_id, adminToken)
      await refreshData(false)
      setStatusMessage(
        `Enrollment removed. ${removed} attendance record(s) were deleted.`,
      )
    } catch (error) {
      setErrorMessage(messageFromError(error))
    } finally {
      setPending(false)
    }
  }

  useEffect(() => {
    if (!monitoring || !adminToken.trim()) {
      return
    }

    let active = true
    let timer: number | undefined
    let currentRequest: AbortController | undefined

    const checkNextFrame = async () => {
      if (!active) {
        return
      }
      const video = videoRef.current
      if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        setStatusMessage('Monitoring is active. Waiting for a camera frame…')
        timer = window.setTimeout(checkNextFrame, 500)
        return
      }

      try {
        const frame = await captureVideoFrame(video)
        currentRequest = new AbortController()
        const result = await checkInWithFace(
          frame,
          adminToken,
          currentRequest.signal,
        )
        if (!active) {
          return
        }
        setLastCheckIn(result)
        setStatusMessage(
          result.person
            ? `${result.message} ${result.person.name} (${result.person.participant_id})`
            : result.message,
        )
        setErrorMessage(null)
        if (
          result.status === 'marked' ||
          result.status === 'checked_in' ||
          result.status === 'checked_out'
        ) {
          await refreshData(false)
        }
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) {
          setErrorMessage(messageFromError(error))
          setStatusMessage('Monitoring paused after an error.')
          setMonitoring(false)
        }
      } finally {
        if (active) {
          timer = window.setTimeout(checkNextFrame, ATTENDANCE_SCAN_INTERVAL_MS)
        }
      }
    }

    void checkNextFrame()
    return () => {
      active = false
      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
      currentRequest?.abort()
    }
  }, [adminToken, monitoring, refreshData])

  const beginMonitoring = () => {
    if (
      !configured ||
      !adminToken.trim() ||
      !cameraActive ||
      !authorizedMonitoring
    ) {
      setErrorMessage(
        'Configure attendance, start the camera, enter the admin token, and confirm authorization.',
      )
      return
    }
    setErrorMessage(null)
    setStatusMessage('Attendance monitoring started; checking every 5 seconds.')
    setMonitoring(true)
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">OPT-IN FACE ATTENDANCE</p>
          <h1>Attendance check-in and check-out</h1>
          <p className="heading-copy">
            The first successful scan checks a person in. Every later successful
            scan that day updates their check-out time to the latest scan.
          </p>
        </div>
        <div className={`session-indicator ${monitoring ? 'is-live' : ''}`}>
          <span className="status-dot" />
          {monitoring ? 'Monitoring' : 'Session stopped'}
        </div>
      </section>

      {!configured && (
        <div className="setup-notice attendance-setup-notice">
          <strong>Local ArcFace attendance is not configured</strong>
          <span>
            Set an attendance admin token in backend/.env, then restart the
            backend. ArcFace processing runs locally; enrolled face templates
            are stored in the local backend roster.
          </span>
        </div>
      )}

      <section className="attendance-workspace">
        <div className="panel attendance-camera-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CAMERA INPUT</p>
              <h2>Attendance camera</h2>
            </div>
            <span className="camera-state">
              <span className="status-dot" />
              {cameraActive ? 'Camera on' : 'Camera off'}
            </span>
          </div>
          <div className={`video-frame ${cameraActive ? 'has-video' : ''}`}>
            <video ref={videoRef} autoPlay muted playsInline />
            {!cameraActive && (
              <div className="camera-placeholder">
                <div className="camera-icon" aria-hidden="true">◉</div>
                <strong>Camera preview is off</strong>
                <span>Start the camera and allow browser access.</span>
              </div>
            )}
            {monitoring && (
              <span className="scan-badge">
                <span className="status-dot" />
                ATTENDANCE LIVE
              </span>
            )}
          </div>
          <div className="camera-controls">
            {!cameraActive ? (
              <button
                className="button button-primary"
                onClick={() => void startCamera()}
              >
                Start camera
              </button>
            ) : (
              <>
                {!monitoring ? (
                  <button
                    className="button button-primary"
                    disabled={!configured || !authorizedMonitoring}
                    onClick={beginMonitoring}
                  >
                    Start check-in/out monitoring
                  </button>
                ) : (
                  <button
                    className="button button-stop"
                    onClick={() => setMonitoring(false)}
                  >
                    Stop monitoring
                  </button>
                )}
                <button className="button button-secondary" onClick={stopCamera}>
                  Stop camera
                </button>
              </>
            )}
          </div>
          <div className={`reading-status ${monitoring ? 'is-active' : ''}`} role="status">
            <span className="status-dot" />
            <span>{statusMessage}</span>
          </div>
          {lastCheckIn?.person && (
            <div className="attendance-match">
              <strong>{lastCheckIn.person.name}</strong>
              <span>ID: {lastCheckIn.person.participant_id}</span>
              {lastCheckIn.similarity !== null && (
                <span>
                  ArcFace cosine similarity: {lastCheckIn.similarity.toFixed(3)}
                </span>
              )}
            </div>
          )}
          {errorMessage && (
            <p className="attendance-error" role="alert">{errorMessage}</p>
          )}
          <label className="authorization-check">
            <input
              type="checkbox"
              checked={authorizedMonitoring}
              onChange={(event) => setAuthorizedMonitoring(event.target.checked)}
              disabled={monitoring}
            />
            <span>
              I am authorized to use this camera, people are informed, and a
              manual check-in option is available.
            </span>
          </label>
          <p className="attendance-disclaimer">
            Checks one frame every 5 seconds while active. If a person remains
            in view, their check-out time keeps updating; stop monitoring to end
            scanning. This records the last recognized scan, not a verified
            departure time. No liveness detection is provided.
          </p>
        </div>

        <div className="panel attendance-management-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ROSTER & CHECK-INS</p>
              <h2>Manage attendance</h2>
            </div>
          </div>
          <label className="attendance-field">
            Attendance admin token
            <input
              type="password"
              autoComplete="off"
              value={adminToken}
              onChange={(event) => setAdminToken(event.target.value)}
              disabled={monitoring || pending}
              placeholder="Enter the local backend token"
            />
          </label>
          <button
            className="button button-secondary attendance-load-button"
            disabled={!configured || !adminToken.trim() || pending || monitoring}
            onClick={() => void refreshData()}
          >
            Load roster and today’s attendance
          </button>

          <div className="attendance-enroll">
            <h3>Enroll a person</h3>
            <label className="attendance-field">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={128}
                disabled={pending || monitoring}
              />
            </label>
            <label className="attendance-field">
              Participant ID
              <input
                value={participantId}
                onChange={(event) => setParticipantId(event.target.value)}
                maxLength={64}
                disabled={pending || monitoring}
              />
            </label>
            <label className="authorization-check enrollment-consent">
              <input
                type="checkbox"
                checked={enrollmentConsent}
                onChange={(event) => setEnrollmentConsent(event.target.checked)}
                disabled={pending || monitoring}
              />
              <span>I confirm this person explicitly consented to face enrollment.</span>
            </label>
            <button
              className="button button-primary"
              disabled={
                !configured ||
                !adminToken.trim() ||
                !cameraActive ||
                !authorizedMonitoring ||
                !enrollmentConsent ||
                !name.trim() ||
                !participantId.trim() ||
                pending ||
                monitoring
              }
              onClick={() => void enrollPerson()}
            >
              {pending ? 'Working…' : 'Enroll from current camera frame'}
            </button>
          </div>

          <div className="attendance-manual">
            <h3>Manual fallback</h3>
            <div className="attendance-manual-controls">
              <select
                value={selectedPersonId}
                onChange={(event) => setSelectedPersonId(event.target.value)}
                disabled={pending || monitoring || people.length === 0}
                aria-label="Select a person for manual check-in"
              >
                <option value="">Select an enrolled person</option>
                {people.map((person) => (
                  <option key={person.person_id} value={person.person_id}>
                    {person.name} · {person.participant_id}
                  </option>
                ))}
              </select>
              <button
                className="button button-secondary"
                disabled={!selectedPersonId || pending || monitoring}
                onClick={() => void markManually()}
              >
                Mark manually
              </button>
            </div>
          </div>

          <div className="attendance-list">
            <div className="attendance-list-heading">
              <h3>Enrolled people</h3>
              <span>{people.length}</span>
            </div>
            {people.length === 0 ? (
              <p className="attendance-empty">Load the roster or enroll the first person.</p>
            ) : (
              people.map((person) => (
                <div className="attendance-person-row" key={person.person_id}>
                  <div>
                    <strong>{person.name}</strong>
                    <span>{person.participant_id}</span>
                  </div>
                  <button
                    className="text-button attendance-remove"
                    disabled={pending || monitoring}
                    onClick={() => void removePerson(person)}
                  >
                    Remove & erase
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="attendance-list">
            <div className="attendance-list-heading">
              <h3>Today’s attendance</h3>
              <span>{records.length}</span>
            </div>
            {records.length === 0 ? (
              <p className="attendance-empty">No attendance recorded today.</p>
            ) : (
              records.map((record) => (
                <div
                  className="attendance-person-row"
                  key={`${record.participant_id}-${record.date}`}
                >
                  <div>
                    <strong>{record.name}</strong>
                    <span>Check-in: {record.checked_in_at} · {record.method}</span>
                    <span>
                      Check-out: {record.checked_out_at ?? 'Not recorded'}
                      {record.checked_out_method
                        ? ` · ${record.checked_out_method}`
                        : ''}
                    </span>
                  </div>
                  <span>{record.participant_id}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </>
  )
}

function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [backend, setBackend] = useState<BackendState>({ status: 'checking' })
  const [activePage, setActivePage] = useState<Page>('reader')
  const [cameraActive, setCameraActive] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [authorizedMonitoring, setAuthorizedMonitoring] = useState(false)
  const [requestPending, setRequestPending] = useState(false)
  const [latestResult, setLatestResult] = useState<PlateReadResponse | null>(null)
  const [lastReadAt, setLastReadAt] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [readingStatus, setReadingStatus] = useState(
    'Camera is off. Start the camera to begin.',
  )
  const [ocrPending, setOcrPending] = useState(false)
  const [ocrResult, setOcrResult] = useState<VisionOCRResponse | null>(null)
  const [ocrErrorMessage, setOcrErrorMessage] = useState<string | null>(null)

  const fetchBackendState = useCallback(async (): Promise<BackendState> => {
    try {
      return { status: 'online', health: await getHealth() }
    } catch (error) {
      return { status: 'offline', message: messageFromError(error) }
    }
  }, [])

  useEffect(() => {
    let active = true
    void fetchBackendState().then((state) => {
      if (active) {
        setBackend(state)
      }
    })
    return () => {
      active = false
    }
  }, [fetchBackendState])

  const refreshHealth = () => {
    setBackend({ status: 'checking' })
    void fetchBackendState().then(setBackend)
  }

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    [],
  )

  const startCamera = async () => {
    setErrorMessage(null)
    setReadingStatus('Requesting camera permission…')
    if (!navigator.mediaDevices?.getUserMedia) {
      setReadingStatus('Camera access is unavailable in this browser context.')
      setErrorMessage(
        'Camera access requires localhost or a secure HTTPS site and a supported browser.',
      )
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          height: { ideal: 720 },
          width: { ideal: 1280 },
        },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
      setReadingStatus('Camera ready. Confirm authorization, then start reading.')
    } catch (error) {
      const message = `Could not start camera: ${messageFromError(error)}`
      setReadingStatus(message)
      setErrorMessage(message)
    }
  }

  const stopCamera = () => {
    setScanning(false)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setAuthorizedMonitoring(false)
    setRequestPending(false)
    setReadingStatus('Camera stopped.')
  }

  const stopScanning = () => {
    setScanning(false)
    setReadingStatus('Reading stopped.')
  }

  useEffect(() => {
    if (!scanning) {
      return
    }

    let active = true
    let timer: number | undefined
    let currentRequest: AbortController | undefined

    const scanNextFrame = async () => {
      if (!active) {
        return
      }

      const video = videoRef.current
      if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        setReadingStatus('Reading started. Waiting for a camera frame…')
        timer = window.setTimeout(scanNextFrame, 500)
        return
      }

      try {
        const frame = await captureVideoFrame(video)
        currentRequest = new AbortController()
        setRequestPending(true)
        setReadingStatus('Reading plate text from the captured frame…')
        const result = await readPlate(frame, currentRequest.signal)
        if (active) {
          setLatestResult(result)
          setLastReadAt(new Date().toLocaleTimeString())
          setErrorMessage(null)
          setReadingStatus(
            result.plate_text
              ? `Read complete. Plate text: ${result.plate_text}`
              : result.partial_plate_text
                ? `Read complete. Partial plate text: ${result.partial_plate_text}`
                : 'Read complete. No plate characters could be read.',
          )
        }
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) {
          const message = messageFromError(error)
          setReadingStatus(`Reading failed: ${message}`)
          setErrorMessage(message)
        }
      } finally {
        if (active) {
          setRequestPending(false)
          timer = window.setTimeout(scanNextFrame, SCAN_INTERVAL_MS)
        }
      }
    }

    void scanNextFrame()
    return () => {
      active = false
      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
      currentRequest?.abort()
    }
  }, [scanning])

  const modelConfigured =
    backend.status === 'online' && backend.health.foundry_configured
  const visionOcrConfigured =
    backend.status === 'online' && backend.health.vision_ocr_configured
  const faceAttendanceConfigured =
    backend.status === 'online' && backend.health.face_attendance_configured

  const readCurrentFrameWithOcr = async () => {
    const video = videoRef.current
    if (!video || !visionOcrConfigured || !authorizedMonitoring) {
      return
    }

    setOcrPending(true)
    setOcrResult(null)
    setOcrErrorMessage(null)
    setReadingStatus('Capturing one frame for Azure Vision OCR…')
    try {
      const frame = await captureVideoFrame(video)
      setReadingStatus('Azure Vision OCR is reading text from this frame…')
      const result = await readTextWithAzureVision(frame)
      setOcrResult(result)
      setReadingStatus(
        result.lines.length
          ? `OCR complete. ${result.lines.length} text line(s) found.`
          : 'OCR complete. No readable text found in this frame.',
      )
    } catch (error) {
      const message = messageFromError(error)
      setOcrErrorMessage(message)
      setReadingStatus(`OCR failed: ${message}`)
    } finally {
      setOcrPending(false)
    }
  }

  const serviceLabel =
    backend.status === 'checking'
      ? 'Checking backend'
      : backend.status === 'offline'
        ? 'Backend offline'
        : modelConfigured
          ? 'Vision model ready'
          : 'Model not configured'

  const beginScanning = () => {
    if (!authorizedMonitoring) {
      setErrorMessage('Confirm you are authorized to monitor this camera before scanning.')
      return
    }
    setLatestResult(null)
    setLastReadAt(null)
    setErrorMessage(null)
    setReadingStatus('Reading started. Waiting for a camera frame…')
    setScanning(true)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Foundry Plate Reader home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>Foundry<span className="brand-light">/</span>Plate Reader</span>
        </a>
        <nav className="page-nav" aria-label="Application pages">
          <button
            className={activePage === 'reader' ? 'active' : ''}
            onClick={() => setActivePage('reader')}
          >
            Plate reader
          </button>
          <button
            className={activePage === 'chat' ? 'active' : ''}
            onClick={() => setActivePage('chat')}
          >
            Foundry chat
          </button>
          <button
            className={activePage === 'attendance' ? 'active' : ''}
            onClick={() => setActivePage('attendance')}
          >
            Attendance
          </button>
        </nav>
        <div className={`service-pill ${backend.status}`}>
          <span className="status-dot" />
          {serviceLabel}
          {backend.status === 'offline' && (
            <button className="text-button" onClick={() => void refreshHealth()}>
              Retry
            </button>
          )}
        </div>
      </header>

      {activePage === 'chat' ? (
        <ChatPage configured={modelConfigured} />
      ) : activePage === 'attendance' ? (
        <AttendancePage configured={faceAttendanceConfigured} />
      ) : (
        <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">AUTHORIZED PRIVATE-SITE PROTOTYPE</p>
          <h1>Vehicle plate reader</h1>
          <p className="heading-copy">
            Start the entrance camera to sample frames and read the clearest
            visible plate.
          </p>
        </div>
        <div className={`session-indicator ${scanning ? 'is-live' : ''}`}>
          <span className="status-dot" />
          {scanning ? 'Scanning' : 'Session stopped'}
        </div>
      </section>

      <section className="workspace">
        <div className="camera-column">
          <div className="panel camera-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">CAMERA INPUT</p>
                <h2>Entrance camera</h2>
              </div>
              <span className="camera-state">
                <span className="status-dot" />
                {cameraActive ? 'Camera on' : 'Camera off'}
              </span>
            </div>
            <div className={`video-frame ${cameraActive ? 'has-video' : ''}`}>
              <video ref={videoRef} autoPlay muted playsInline />
              {!cameraActive && (
                <div className="camera-placeholder">
                  <div className="camera-icon" aria-hidden="true">◉</div>
                  <strong>Camera preview is off</strong>
                  <span>Start the camera and allow browser access.</span>
                </div>
              )}
              {scanning && (
                <span className="scan-badge">
                  <span className="status-dot" />
                  LIVE SCAN
                </span>
              )}
            </div>
            <div className="camera-controls">
              {!cameraActive ? (
                <button className="button button-primary" onClick={() => void startCamera()}>
                  <span aria-hidden="true">▶</span>
                  Start camera
                </button>
              ) : (
                <>
                  {!scanning ? (
                    <button
                      className="button button-primary"
                      disabled={!modelConfigured || !authorizedMonitoring}
                      onClick={beginScanning}
                    >
                      <span aria-hidden="true">◉</span>
                      Start scanning
                    </button>
                  ) : (
                    <button className="button button-stop" onClick={stopScanning}>
                      Stop scanning
                    </button>
                  )}
                  <button className="button button-secondary" onClick={stopCamera}>
                    Stop camera
                  </button>
                  <button
                    className="button button-secondary"
                    disabled={
                      !visionOcrConfigured ||
                      !authorizedMonitoring ||
                      scanning ||
                      requestPending ||
                      ocrPending
                    }
                    onClick={() => void readCurrentFrameWithOcr()}
                  >
                    {ocrPending ? 'Reading text…' : 'Read text once (Azure OCR)'}
                  </button>
                </>
              )}
            </div>
            <div
              className={`reading-status ${requestPending ? 'is-reading' : scanning ? 'is-active' : ''}`}
              role="status"
              aria-live="polite"
            >
              <span className="status-dot" />
              <span>{readingStatus}</span>
            </div>
            <label className="authorization-check">
              <input
                type="checkbox"
                checked={authorizedMonitoring}
                onChange={(event) => setAuthorizedMonitoring(event.target.checked)}
                disabled={scanning || ocrPending}
              />
              <span>
                I am authorized to monitor this camera and process vehicle plate
                images at this site.
              </span>
            </label>
            {!modelConfigured && (
              <div className="setup-notice">
                <strong>Foundry model setup required for continuous scanning</strong>
                <span>
                  Configure the Foundry deployment to use periodic model-based
                  plate reading. Azure OCR can be tested separately when configured.
                </span>
                {backend.status === 'offline' && <span>{backend.message}</span>}
              </div>
            )}
            {!visionOcrConfigured && (
              <div className="setup-notice">
                <strong>Azure Vision OCR is not configured</strong>
                <span>
                  Add its endpoint and key to backend/.env, then restart the backend.
                </span>
              </div>
            )}
          </div>

          <div className="privacy-note">
            <span className="privacy-icon" aria-hidden="true">◆</span>
            <p>
              Frames are sent to the configured vision model only while scanning.
              This prototype does not save images or plate history.
            </p>
          </div>
        </div>

        <aside className="panel result-panel" aria-live="polite">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">LATEST FRAME</p>
              <h2>Reading result</h2>
            </div>
            {requestPending && <span className="loading-indicator">Analyzing</span>}
          </div>

          {errorMessage ? (
            <div className="result-state result-error">
              <span className="result-symbol" aria-hidden="true">!</span>
              <strong>Could not read this frame</strong>
              <p>{errorMessage}</p>
            </div>
          ) : latestResult ? (
            <div className="plate-result">
              {latestResult.plate_text ? (
                <>
                <span className="result-label">PLATE TEXT</span>
                <div className="plate-card">
                  <span className="plate-country">DETECTED</span>
                  <strong>{latestResult.plate_text}</strong>
                  <span className="plate-country">VEHICLE REGISTRATION</span>
                </div>
                <div className="confidence-row">
                  <span>Model confidence estimate</span>
                  <strong>
                    {latestResult.confidence === null
                      ? 'Not provided'
                      : `${Math.round(latestResult.confidence * 100)}%`}
                  </strong>
                </div>
                <div className="review-warning">
                  <span aria-hidden="true">!</span>
                  Verify every reading manually. The model may misread characters.
                </div>
                </>
              ) : (
                <div className="no-plate-result">
                <span className="result-symbol" aria-hidden="true">—</span>
                <strong>No readable plate found</strong>
                <p>
                  {latestResult.notes ||
                    'No clear vehicle plate was present in the sampled frame.'}
                </p>
              </div>
              )}
              {latestResult.partial_plate_text && (
                <div className="partial-read">
                  <span className="result-label">PARTIAL READ · UNVERIFIED</span>
                  <strong>{latestResult.partial_plate_text}</strong>
                  <p>Only characters the model could read are shown; ? marks an unclear character.</p>
                </div>
              )}
              <div className="image-description">
                <span className="result-label">WHAT THE MODEL SEES</span>
                <p>{latestResult.image_description}</p>
              </div>
              {latestResult.plate_text && latestResult.notes && (
                <p className="result-notes">{latestResult.notes}</p>
              )}
            </div>
          ) : (
            <div className="result-state">
              <span className="result-symbol" aria-hidden="true">⌁</span>
              <strong>Waiting for a frame</strong>
              <p>Start the camera and scanning to read a frame.</p>
            </div>
          )}

          <div className="result-footer">
            <span>Last reading</span>
            <strong>{lastReadAt || '—'}</strong>
          </div>

          <section className="ocr-result" aria-live="polite">
            <div className="ocr-result-heading">
              <div>
                <p className="eyebrow">AZURE VISION OCR</p>
                <h3>Detected text</h3>
              </div>
              <span className={`ocr-config-state ${visionOcrConfigured ? 'ready' : ''}`}>
                <span className="status-dot" />
                {visionOcrConfigured ? 'Ready' : 'Not configured'}
              </span>
            </div>
            {ocrPending ? (
              <p className="ocr-message" role="status">Reading text from one frame…</p>
            ) : ocrErrorMessage ? (
              <p className="ocr-message ocr-error" role="alert">{ocrErrorMessage}</p>
            ) : ocrResult ? (
              ocrResult.lines.length > 0 ? (
                <div className="ocr-lines">
                  {ocrResult.lines.map((line, index) => (
                    <div className="ocr-line" key={`${index}-${line.text}`}>
                      <div className="ocr-line-content">
                        <span>{line.text}</span>
                        {line.registration_check.status !== 'no_match' && (
                          <>
                            <strong
                              className={`registration-check ${line.registration_check.status}`}
                            >
                              {line.registration_check.status === 'match'
                                ? `${registrationFormatLabel(line.registration_check.format)} format match`
                                : 'Manual review'}
                            </strong>
                            <small className="registration-message">
                              {line.registration_check.message}
                            </small>
                          </>
                        )}
                      </div>
                      <small className="ocr-confidence">
                        {line.confidence === null
                          ? 'Confidence unavailable'
                          : `${Math.round(line.confidence * 100)}% OCR confidence`}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ocr-message">No readable text found in this frame.</p>
              )
            ) : (
              <p className="ocr-message">
                Start the camera and select <strong>Read text once</strong>. OCR
                runs only when you request it.
              </p>
            )}
            <p className="ocr-disclaimer">
              Format checks are syntactic only and do not confirm registration
              with an official database. Special/legacy formats need manual review.
            </p>
          </section>
        </aside>
      </section>

      <section className="info-grid">
        <article className="info-card">
          <span className="info-number">01</span>
          <div>
            <h3>Periodic sampling</h3>
            <p>
              While scanning, one frame is sent every 5 seconds. This is not a
              vehicle-arrival detector.
            </p>
          </div>
        </article>
        <article className="info-card">
          <span className="info-number">02</span>
          <div>
            <h3>Review before use</h3>
            <p>
              AI plate text and confidence are estimates. Confirm a plate
              visually before acting on it.
            </p>
          </div>
        </article>
        <article className="info-card">
          <span className="info-number">03</span>
          <div>
            <h3>Authorized cameras only</h3>
            <p>Use only on an entrance and camera you are authorized to monitor.</p>
          </div>
        </article>
      </section>

      <footer className="page-footer">
        <span>AI Foundry Image Reader · Prototype</span>
        <span>{requestPending ? 'Frame processing' : 'No frame processing'}</span>
      </footer>
        </>
      )}
    </main>
  )
}

export default App
