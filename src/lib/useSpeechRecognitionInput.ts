import { useCallback, useEffect, useRef, useState } from "react"
import { ensureMicrophonePermission, humanizeMediaPermissionError } from "./mediaRecorderMime"
import {
  combineSpeechSessionDisplay,
  createThrottledSpeechDisplay,
  parseSpeechResultsList,
  speechRecognitionListenUntilStopped,
  speechRecognitionOptionsForPlatform,
} from "./speechRecognitionTranscript"

type SpeechRecognitionInstance = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((ev: { results: SpeechRecognitionResultList }) => void) | null
  onerror: ((ev?: Event & { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function speechCtor(): (new () => SpeechRecognitionInstance) | undefined {
  if (typeof window === "undefined") return undefined
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export type SpeechRecognitionInputOptions = {
  /** Fired once when a listen session ends (user stop, send, or single-phrase completion on mobile). */
  onSessionEnd?: (finalText: string) => void
  /** Show interim words on phones (platform assistant FAB). Default false on mobile. */
  preferLiveTranscript?: boolean
  /** Never fail silently — iPad review treated a no-op mic tap as a bug. */
  onError?: (message: string) => void
}

/** Browser speech-to-text into a string; shared by dashboard assistant and global FAB. */
export function useSpeechRecognitionInput(
  onDisplay: (text: string) => void,
  options?: SpeechRecognitionInputOptions,
) {
  const [speechSupported, setSpeechSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const voiceBaseRef = useRef("")
  const voiceKeepRef = useRef(false)
  const throttleRef = useRef<ReturnType<typeof createThrottledSpeechDisplay> | null>(null)
  const lastDisplayRef = useRef("")
  const onDisplayRef = useRef(onDisplay)
  const onSessionEndRef = useRef(options?.onSessionEnd)
  const onErrorRef = useRef(options?.onError)
  onDisplayRef.current = onDisplay
  onSessionEndRef.current = options?.onSessionEnd
  onErrorRef.current = options?.onError

  const setDisplay = useCallback((text: string) => {
    lastDisplayRef.current = text
    onDisplayRef.current(text)
  }, [])

  useEffect(() => {
    setSpeechSupported(Boolean(speechCtor()))
  }, [])

  const endSession = useCallback((notify: boolean) => {
    voiceKeepRef.current = false
    throttleRef.current?.flushNow()
    throttleRef.current?.cancel()
    throttleRef.current = null
    try {
      recognitionRef.current?.stop()
    } catch {
      /* ignore */
    }
    recognitionRef.current = null
    setListening(false)
    if (notify) onSessionEndRef.current?.(lastDisplayRef.current)
  }, [])

  const stopListening = useCallback(() => {
    const notify = voiceKeepRef.current
    endSession(notify)
  }, [endSession])

  const startListening = useCallback(
    async (baseText = "") => {
      const Ctor = speechCtor()
      if (!Ctor) {
        onErrorRef.current?.("Voice dictation is not available on this device. Type your request instead.")
        return false
      }
      try {
        await ensureMicrophonePermission()
      } catch (err) {
        onErrorRef.current?.(humanizeMediaPermissionError(err, "microphone"))
        return false
      }
      try {
        endSession(false)
        voiceKeepRef.current = true
        voiceBaseRef.current = baseText
        lastDisplayRef.current = baseText
        throttleRef.current = createThrottledSpeechDisplay((display) => setDisplay(display))
        const rec = new Ctor()
        recognitionRef.current = rec
        const opts = options?.preferLiveTranscript
          ? speechRecognitionListenUntilStopped()
          : speechRecognitionOptionsForPlatform()
        rec.continuous = opts.continuous
        rec.interimResults = opts.interimResults
        rec.lang = "en-US"
        rec.onresult = (ev: { results: SpeechRecognitionResultList }) => {
          const parsed = parseSpeechResultsList(ev.results)
          setDisplay(combineSpeechSessionDisplay(voiceBaseRef.current, parsed))
        }
        rec.onerror = (ev) => {
          const code = ev && "error" in ev ? String(ev.error) : ""
          if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
            onErrorRef.current?.(
              "Microphone access was blocked. On iPhone or iPad, open Settings → Tradesman → Microphone, then try again.",
            )
          }
          endSession(true)
        }
        rec.onend = () => {
          throttleRef.current?.flushNow()
          if (voiceKeepRef.current && recognitionRef.current) {
            if (!opts.continuous) {
              endSession(true)
              return
            }
            window.setTimeout(() => {
              try {
                recognitionRef.current?.start()
              } catch {
                endSession(true)
              }
            }, 280)
            return
          }
          endSession(false)
        }
        rec.start()
        setListening(true)
        return true
      } catch {
        endSession(false)
        onErrorRef.current?.("Could not start the microphone. Type your request instead.")
        return false
      }
    },
    [endSession, setDisplay, options?.preferLiveTranscript],
  )

  const toggleListening = useCallback(
    async (baseText = "") => {
      if (listening) {
        stopListening()
        return false
      }
      return startListening(baseText)
    },
    [listening, startListening, stopListening],
  )

  useEffect(() => () => endSession(false), [endSession])

  return { speechSupported, listening, startListening, stopListening, toggleListening }
}
