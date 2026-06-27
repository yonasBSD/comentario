import { Component, effect, inject } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UntilDestroy } from '@ngneat/until-destroy';
import { ApiGeneralService } from '../../../../../generated-api';
import { ConfigService } from '../../../../_services/config.service';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { ToastService } from '../../../../_services/toast.service';
import { DynamicConfig } from '../../../../_models/config';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { DynConfigSectionNamePipe } from '../../_pipes/dyn-config-section-name.pipe';
import { ConfigSectionEditComponent } from '../config-section-edit/config-section-edit.component';

@UntilDestroy()
@Component({
    selector: 'app-config-edit',
    templateUrl: './config-edit.component.html',
    imports: [
        SpinnerDirective,
        ReactiveFormsModule,
        KeyValuePipe,
        DynConfigSectionNamePipe,
        ConfigSectionEditComponent,
        RouterLink,
    ],
})
export class ConfigEditComponent {

    private readonly router    = inject(Router);
    private readonly fb        = inject(FormBuilder);
    private readonly configSvc = inject(ConfigService);
    private readonly api       = inject(ApiGeneralService);
    private readonly toastSvc  = inject(ToastService);

    /** Config being edited. */
    config?: DynamicConfig;

    /** Edit form. */
    form = this.fb.group({});

    readonly saving = processingStatus();

    constructor() {
        const ref = effect(() => {
            // Make a clone of the original config
            this.config = this.configSvc.dynamicConfig().clone();

            // Create a form group per config section
            Object.keys(this.config.bySection).forEach(s => this.form.addControl(s, this.fb.group({}), {emitEvent: false}));

            // Only run this once
            ref.destroy();
        });
    }

    submit() {
        // Make sure the form is valid
        if (!this.config || !this.form.valid) {
            return;
        }

        // Submit the config to the backend
        this.api.configDynamicUpdate(this.config.items)
            .pipe(this.saving.processing())
            .subscribe(() => {
                // Reload the config
                this.configSvc.dynamicReload();
                // Add a success toast
                this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});
                // Go back to the list
                this.router.navigate([Paths.manage.config.dynamic]);
            });
    }
}
