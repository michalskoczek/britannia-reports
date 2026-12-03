import { Provider } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';

export const translateTestingProviders: Provider[] = [provideTranslateService()];
