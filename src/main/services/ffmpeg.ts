import { spawn } from 'child_process'
import { join } from 'path'
import { app } from 'electron'
import { is } from '@electron-toolkit/utils'

export interface EncodeOptions {
  quality: string  // 'lossless' | 'high' | 'balanced'
  fps: number
  trimStartMs?: number
  trimEndMs?: number
}

export class FFmpegService {
  private getBinaryPath(): string {
    if (is.dev) {
      return join(app.getAppPath(), 'resources', 'ffmpeg', 'ffmpeg')
    }
    return join(process.resourcesPath, 'ffmpeg', 'ffmpeg')
  }

  async encode(
    inputPath: string,
    outputPath: string,
    opts: EncodeOptions,
    onProgress: (pct: number) => void
  ): Promise<void> {
    // Try hardware-accelerated HEVC first, fall back to H.264 software
    try {
      await this.runEncode(inputPath, outputPath, opts, onProgress, 'hevc_hw')
    } catch {
      console.warn('HEVC hardware encoder failed, falling back to H.264')
      await this.runEncode(inputPath, outputPath, opts, onProgress, 'h264_sw')
    }
  }

  private runEncode(
    inputPath: string,
    outputPath: string,
    opts: EncodeOptions,
    onProgress: (pct: number) => void,
    profile: 'hevc_hw' | 'h264_sw'
  ): Promise<void> {
    const { quality, fps, trimStartMs, trimEndMs } = opts

    const trimArgs = [
      ...(typeof trimStartMs === 'number' && trimStartMs > 0 ? ['-ss', formatFfmpegTime(trimStartMs)] : []),
      ...(typeof trimEndMs === 'number' && trimEndMs > 0 ? ['-to', formatFfmpegTime(trimEndMs)] : [])
    ]

    let videoArgs: string[]
    if (profile === 'hevc_hw') {
      // Apple Silicon hardware encoder
      const qScale = quality === 'lossless' ? '60' : quality === 'high' ? '50' : '35'
      videoArgs = [
        '-c:v', 'hevc_videotoolbox',
        '-q:v', qScale,
        '-tag:v', 'hvc1',            // Required for Apple/QuickTime compatibility
        '-pix_fmt', 'yuv420p'        // Maximum player compatibility
      ]
    } else {
      // Software H.264 fallback
      const crf = quality === 'lossless' ? '16' : quality === 'high' ? '20' : '26'
      videoArgs = [
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', crf,
        '-profile:v', 'high',
        '-level', '4.2',
        '-pix_fmt', 'yuv420p'
      ]
    }

    const args = [
      '-i', inputPath,
      ...trimArgs,
      ...videoArgs,
      '-vf', 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1',
      '-r', String(fps),
      '-c:a', 'aac',
      '-b:a', '320k',
      '-movflags', '+faststart',     // Web-optimised for YouTube / streaming
      '-y',
      outputPath
    ]

    return new Promise((resolve, reject) => {
      const ffmpeg = spawn(this.getBinaryPath(), args)
      let duration = 0
      let stderr = ''

      ffmpeg.stderr.on('data', (data: Buffer) => {
        const output = data.toString()
        stderr += output

        // Parse duration on first pass
        const durationMatch = output.match(/Duration: (\d{2}):(\d{2}):(\d{2})/)
        if (durationMatch) {
          duration =
            parseInt(durationMatch[1]) * 3600 +
            parseInt(durationMatch[2]) * 60 +
            parseInt(durationMatch[3])
        }

        // Parse progress time
        const timeMatch = output.match(/time=(\d{2}):(\d{2}):(\d{2})/)
        if (timeMatch && duration > 0) {
          const current =
            parseInt(timeMatch[1]) * 3600 +
            parseInt(timeMatch[2]) * 60 +
            parseInt(timeMatch[3])
          onProgress(Math.min((current / duration) * 100, 99))
        }
      })

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          onProgress(100)
          resolve()
        } else {
          reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-500)}`))
        }
      })

      ffmpeg.on('error', reject)
    })
  }
}

function formatFfmpegTime(ms: number) {
  const totalSec = Math.max(0, ms / 1000)
  return totalSec.toFixed(3)
}
