import { Provider } from '@angular/core';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';

/** Turns off the Material animations, so a spec does not wait for a panel or a dialog to finish one. */
export const animationsDisabledTestingProviders: Provider[] = [
  { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
];
