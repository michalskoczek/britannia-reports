import { Type } from '@angular/core';

export interface Tab {
  id: string;
  name: string;
  defaultActive: boolean;
  component: Type<any>;
}
