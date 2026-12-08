import { Type } from '@angular/core';

export interface Tab {
  id: string;
  name: string;
  /** A Material Symbols name: the report's mark in the side panel, and its only one when the panel is collapsed. */
  icon: string;
  defaultActive: boolean;
  component: Type<any>;
}
