export type SnackbarType = 'success' | 'info' | 'warning' | 'error';

/** What a snackbar says. The texts are translate keys; a text that is not a key is shown as it is. */
export interface SnackbarMessage {
  type: SnackbarType;
  title: string;
  description?: string;
}
