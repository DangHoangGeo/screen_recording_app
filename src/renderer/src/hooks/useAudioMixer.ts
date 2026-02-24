import { useCallback, useRef } from 'react'
import { useSettingsStore } from '../stores/settingsStore'

export function useAudioMixer() {
  const contextRef = useRef<AudioContext | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)

  const { micEnabled, systemAudioEnabled, selectedMicId } = useSettingsStore()

  const createMixedAudioStream = useCallback(
    async (screenStream: MediaStream): Promise<MediaStream> => {
      const ctx = new AudioContext()
      contextRef.current = ctx
      await ctx.resume().catch(() => undefined)
      const destination = ctx.createMediaStreamDestination()

      if (systemAudioEnabled) {
        const systemTracks = screenStream.getAudioTracks()
        if (systemTracks.length > 0) {
          const systemSource = ctx.createMediaStreamSource(new MediaStream(systemTracks))
          const systemGain = ctx.createGain()
          systemGain.gain.value = 1
          systemSource.connect(systemGain)
          systemGain.connect(destination)
        }
      }

      if (micEnabled) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
            video: false
          })
          micStreamRef.current = micStream
          const micSource = ctx.createMediaStreamSource(micStream)
          const micGain = ctx.createGain()
          micGain.gain.value = 1
          micSource.connect(micGain)
          micGain.connect(destination)
        } catch (error) {
          console.warn('Failed to capture microphone audio', error)
        }
      }

      return destination.stream
    },
    [micEnabled, selectedMicId, systemAudioEnabled]
  )

  const destroy = useCallback(async () => {
    micStreamRef.current?.getTracks().forEach((track) => track.stop())
    micStreamRef.current = null

    if (contextRef.current) {
      await contextRef.current.close().catch(() => undefined)
      contextRef.current = null
    }
  }, [])

  return { createMixedAudioStream, destroy }
}
