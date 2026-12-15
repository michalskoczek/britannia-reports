/**
 * How long the object URL stays valid after the click. Revoking it at once can cancel the download
 * in some browsers (Safari), because the click only queues it.
 */
export const REVOKE_DELAY_MS = 10_000;

/**
 * Downloads `blob` as `name` through an object URL and a temporary link. Call it from the teacher's
 * click: iOS Safari drops a download that does not come from a user gesture.
 */
export const saveFile = (blob: Blob, name: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
};
