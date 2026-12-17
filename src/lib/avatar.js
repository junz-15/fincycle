import { supabase } from './supabase'
import { unwrap } from './data'

// Foto profil disimpan di folder milik user sendiri: <user_id>/avatar-<waktu>.jpg
// Aturan aksesnya sama dengan gambar tabungan, dan ikut terhapus saat akun dihapus.
const bucket = () => supabase.storage.from('savings')

async function findAvatars(userId) {
  const files = unwrap(await bucket().list(userId, { limit: 1000 }))
  return files.filter((f) => f.name.startsWith('avatar-')).map((f) => `${userId}/${f.name}`).sort()
}

export async function loadAvatarUrl(userId) {
  const paths = await findAvatars(userId)
  if (!paths.length) return null
  const [signed] = unwrap(await bucket().createSignedUrls([paths.at(-1)], 3600))
  return signed?.signedUrl ?? null
}

// Potong jadi persegi di tengah dan kecilkan ke 800px: cukup tajam saat dibuka besar, tetap ringan
async function toSquareJpeg(file) {
  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error('Format gambar tidak didukung. Pakai JPG, PNG, atau WEBP.')
  }
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(800, side)
  canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

export async function uploadAvatar(userId, file) {
  if (!file.type.startsWith('image/')) throw new Error('File harus berupa gambar.')
  if (file.size > 10 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 10 MB.')
  const old = await findAvatars(userId)
  const blob = await toSquareJpeg(file)
  unwrap(await bucket().upload(`${userId}/avatar-${Date.now()}.jpg`, blob, { contentType: 'image/jpeg' }))
  if (old.length) await bucket().remove(old)
}

export async function removeAvatar(userId) {
  const old = await findAvatars(userId)
  if (old.length) unwrap(await bucket().remove(old))
}
