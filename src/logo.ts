const SIDE = 160

/** Rimpicciolisce l'immagine in un quadrato bianco: pochi KB, adatti a stare nel database. */
export async function squareLogo(file: Blob): Promise<string> {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIDE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, SIDE, SIDE)
  ctx.imageSmoothingQuality = 'high'
  const scale = SIDE / Math.max(image.width, image.height)
  const [w, h] = [image.width * scale, image.height * scale]
  ctx.drawImage(image, (SIDE - w) / 2, (SIDE - h) / 2, w, h)
  return canvas.toDataURL('image/jpeg', 0.9)
}
