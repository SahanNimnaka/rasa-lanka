import { apiClient, bootstrapCsrf, toApiError } from '../api'
import type { ApiEnvelope } from '../../types/api'
import type { DetectionDto } from '../../types/apiDetection'

/** Turn a base64 data URL (from the camera or file picker) into a Blob. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl)
  if (!match) {
    throw new Error('The image could not be read.')
  }

  const [, mimeType = 'application/octet-stream', isBase64, payload] = match
  if (!isBase64) {
    return new Blob([decodeURIComponent(payload)], { type: mimeType })
  }

  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes], { type: mimeType })
}

function fileNameFor(blob: Blob, name?: string): string {
  if (name?.trim()) {
    return name.trim()
  }
  const extension = blob.type.split('/')[1] ?? 'jpg'
  return `photo.${extension === 'jpeg' ? 'jpg' : extension}`
}

/** Send a photo to the backend, which runs the ingredient detection model. */
export async function detectIngredients(
  dataUrl: string,
  name?: string,
): Promise<DetectionDto> {
  try {
    const blob = dataUrlToBlob(dataUrl)
    const form = new FormData()
    form.append('image', blob, fileNameFor(blob, name))

    await bootstrapCsrf()
    const response = await apiClient.post<ApiEnvelope<DetectionDto>>(
      '/detect',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )

    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}
