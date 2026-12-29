// 사진 파일에서 위치(GPS)·촬영 시각(EXIF) 읽기 + 썸네일 생성. 모든 처리는 기기 안에서만 한다.
/* global exifr */

export async function readPhotoFile(file, idx) {
  let lat = null;
  let lng = null;
  let time = null;
  try {
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      lat = gps.latitude;
      lng = gps.longitude;
    }
  } catch {
    /* 위치 정보 없음 */
  }
  try {
    const meta = await exifr.parse(file, ['DateTimeOriginal', 'CreateDate']);
    const d = meta?.DateTimeOriginal || meta?.CreateDate;
    if (d instanceof Date && !Number.isNaN(d.getTime())) time = d.getTime();
  } catch {
    /* 촬영 시각 없음 */
  }
  return {
    id: `ph_${Date.now().toString(36)}_${idx}`,
    file: file.name,
    lat,
    lng,
    time,
    cat: null,
    thumb: await makeThumb(file),
  };
}

async function makeThumb(file, max = 360) {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    /* HEIC 등 브라우저가 못 여는 형식 → EXIF 내장 썸네일 시도 */
  }
  try {
    const buf = await exifr.thumbnail(file);
    if (buf) {
      return await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => resolve(null);
        r.readAsDataURL(new Blob([buf], { type: 'image/jpeg' }));
      });
    }
  } catch {
    /* 썸네일 없음 */
  }
  return null;
}
