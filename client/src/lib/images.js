/** Ảnh từ Unsplash — https://unsplash.com/license */
const UNSPLASH = 'https://images.unsplash.com'

export function unsplash(id, { w = 800, h, q = 80, fit = 'crop' } = {}) {
  const params = new URLSearchParams({
    auto: 'format',
    fit,
    w: String(w),
    q: String(q),
  })
  if (h) params.set('h', String(h))
  return `${UNSPLASH}/${id}?${params}`
}

export const IMAGES = {
  hero: {
    src: unsplash('photo-1518770660439-4636190af475', { w: 960, h: 640, q: 85 }),
    alt: 'Bo mạch điện tử và linh kiện IoT',
    credit: 'Unsplash',
    creditUrl: 'https://unsplash.com/photos/photo-1518770660439-4636190af475',
  },
  auth: {
    src: unsplash('photo-1581091226825-a6a2a5aee158', { w: 900, h: 1200, q: 85 }),
    alt: 'Kỹ sư làm việc với thiết bị điện tử',
    credit: 'Unsplash',
    creditUrl: 'https://unsplash.com/photos/photo-1581091226825-a6a2a5aee158',
  },
  steps: {
    upload: {
      src: unsplash('photo-1558494949-ef010cbdcc31', { w: 600, h: 360, q: 80 }),
      alt: 'Máy chủ và hạ tầng cloud',
    },
    device: {
      src: unsplash('photo-1558618666-fcd25c85cd64', { w: 600, h: 360, q: 80 }),
      alt: 'Bo mạch vi điều khiển ESP32',
    },
    ota: {
      src: unsplash('photo-1563986768609-322da13575f3', { w: 600, h: 360, q: 80 }),
      alt: 'Bảo mật và cập nhật phần mềm',
    },
  },
  catalog: {
    src: unsplash('photo-1518432031352-d6fc5c10da5a', { w: 1200, h: 280, q: 80 }),
    alt: 'Thiết bị IoT và bo mạch điện tử',
  },
}
