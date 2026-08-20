/// <reference types="@angular/localize" />
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject, provideAppInitializer, Provider, provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { PlatformLocation } from '@angular/common';
import { FormFieldBinding, provideSignalFormsConfig } from '@angular/forms/signals';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { provideHighlightOptions } from 'ngx-highlightjs';
import { environment } from './environments/environment';
import { Configuration } from './generated-api';
import { httpErrorHandlerInterceptor } from './app/_services/http-error-handler.interceptor';
import { Utils } from './app/_utils/utils';
import { provideLanguage } from './environments/languages';
import { ConfigService } from './app/_services/config.service';
import { PluginService } from './app/_modules/plugin/_services/plugin.service';
import { provideRouting } from './app/provide-routing';
import { AppComponent } from './app/app/app.component';

const provideApiConfig = (): Provider =>
    ({
        provide: Configuration,
        useFactory: (pl: PlatformLocation) => new Configuration({
            // Extract the base HREF from the current document, remove the language root (such as 'en/') from the base,
            // and append the API base path
            basePath: Utils.joinUrl(pl.getBaseHrefFromDOM().replace(/[\w-]+\/$/, ''), environment.apiBasePath),
        }),
        deps: [PlatformLocation],
    });

/** Whether the 'is-valid' class is to be set on the field binding. */
const fieldValid = (f: FormFieldBinding) => {
    // Skip setting .is-valid on any element carrying the .skip-valid class (used in filter toolbars)
    if (f.element.classList.contains('skip-valid')) {
        return false;
    }

    // Also, don't set is-valid class on checkboxes and radios because it would turn them green once touched
    if (f.element instanceof HTMLInputElement && (f.element.type === 'checkbox' || f.element.type === 'radio')) {
        return false;
    }

    const fs = f.state();
    return fs.touched() && fs.valid();
};

/** Whether the 'is-invalid' class is to be set on the field binding. */
const fieldInvalid = (f: FormFieldBinding) => {
    const fs = f.state();
    return fs.touched() && fs.invalid();
};

bootstrapApplication(AppComponent, {
    providers: [
        provideZoneChangeDetection(),
        provideRouting(),
        provideSignalFormsConfig({
            // Map Angular control states to Bootstrap validation classes
            classes: {
                'is-valid':   f => fieldValid(f),
                'is-invalid': f => fieldInvalid(f),
            }
        }),
        // HTTP client
        provideHttpClient(withInterceptors([httpErrorHandlerInterceptor])),
        // ngx-highlightjs
        provideHighlightOptions({
            coreLibraryLoader: () => import('highlight.js/lib/core'),
            languages: {
                html:     () => import('highlight.js/lib/languages/xml'),
                json:     () => import('highlight.js/lib/languages/json'),
                markdown: () => import('highlight.js/lib/languages/markdown'),
            },
        }),
        // API configuration
        provideApiConfig(),
        provideLanguage(),
        // ng2-charts
        provideCharts(withDefaultRegisterables()),
        // Initialise the services
        provideAppInitializer(() => inject(ConfigService).init()),
        provideAppInitializer(() => inject(PluginService).init()),
    ],
})
    .catch(err => console.error(err));
