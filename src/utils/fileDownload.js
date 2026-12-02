/**
 * Save a Blob using the File System Access API when available so callers can wait
 * for the user to confirm saving before showing a success notification.
 * Falls back to a standard anchor download when the picker API is unavailable.
 *
 * @param {Blob} blob
 * @param {string} filename
 * @param {string} description
 * @param {string} mimeType
 * @param {string[]} extensions
 * @returns {Promise<'saved' | 'cancelled'>}
 */
export async function saveBlobWithPicker(blob, filename, description, mimeType, extensions) {
  if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
    try {
      const fileHandle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description, accept: { [mimeType]: extensions } }],
      })
      const writable = await fileHandle.createWritable()
      await writable.write(blob)
      await writable.close()
      return 'saved'
    } catch (pickerErr) {
      if (pickerErr?.name === 'AbortError') return 'cancelled'
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  document.body.appendChild(link)
  link.click()
  await new Promise((resolve) => {
    setTimeout(() => {
      if (document.body.contains(link)) document.body.removeChild(link)
      URL.revokeObjectURL(url)
      resolve()
    }, 800)
  })
  return 'saved'
}
