const MAX_SIDE = 1600;

/**
 * Shrinks a photo before upload, which saves mobile data and makes reading faster.
 * An <img> is used because phones with little memory open it at a reduced size. A 50 MP photo needs 200 MB opened in full.
 */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.naturalWidth * scale);
    canvas.height = Math.round(picture.naturalHeight * scale);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.src = '';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    canvas.width = 0;
    return blob ?? file;
  } catch {
    // Some browsers cannot open every format. The server checks the original instead.
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
