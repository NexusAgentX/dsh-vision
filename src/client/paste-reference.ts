/** Pure helpers for pasted-image reference labels and composer positioning. */

interface ReferenceOccurrence {
  source: string
  ref: string
  offset: number
  length: number
}

interface ReferenceSnapshot {
  draft: string
  occurrences: readonly ReferenceOccurrence[]
}

const IMAGE_EXTENSION = /\.(png|jpe?g|gif|webp)$/iu

function extensionFor(fileName: string, mediaType: string): string {
  const match = IMAGE_EXTENSION.exec(fileName.trim())
  if (match !== null) {
    const extension = match[1]?.toLowerCase()
    return extension === 'jpeg' ? '.jpg' : `.${extension}`
  }
  switch (mediaType.toLowerCase()) {
    case 'image/jpeg': return '.jpg'
    case 'image/gif': return '.gif'
    case 'image/webp': return '.webp'
    default: return '.png'
  }
}

/** Allocate image1.ext, image2.ext, ... without colliding with active draft images. */
export function nextImageLabel(used: ReadonlySet<string>, fileName: string, mediaType: string): string {
  const extension = extensionFor(fileName, mediaType)
  for (let index = 1; index <= 10_000; index += 1) {
    const label = `image${index}${extension}`
    if (!used.has(label)) return label
  }
  throw new Error('too many pasted image references')
}

/** Locate the end of the complete rendered reference plus its managed separator. */
export function cursorAfterReference(snapshot: ReferenceSnapshot, source: string, ref: string): number | undefined {
  const occurrence = snapshot.occurrences.find(candidate => candidate.source === source && candidate.ref === ref)
  if (occurrence === undefined) return undefined
  const end = occurrence.offset + occurrence.length
  return snapshot.draft[end] === ' ' ? end + 1 : end
}

/** Keep the model/session projection intentionally free of labels and prompts. */
export function serializePastedPath(absolutePath: string): string {
  if (absolutePath === '') throw new Error('pasted image path is empty')
  return absolutePath
}
