import { Component, inject, linkedSignal } from '@angular/core';
import { FieldTree, form, FormRoot } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { ApiGeneralService } from '../../../../../generated-api';
import { ConfigService } from '../../../../_services/config.service';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { ToastService } from '../../../../_services/toast.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { DynConfigSectionNamePipe } from '../../_pipes/dyn-config-section-name.pipe';
import { ConfigSectionEditComponent } from '../config-section-edit/config-section-edit.component';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-config-edit',
    templateUrl: './config-edit.component.html',
    imports: [
        SpinnerDirective,
        DynConfigSectionNamePipe,
        ConfigSectionEditComponent,
        RouterLink,
        FormRoot,
        SubmitFormDirective,
    ],
})
export class ConfigEditComponent {

    private readonly router    = inject(Router);
    private readonly configSvc = inject(ConfigService);
    private readonly api       = inject(ApiGeneralService);
    private readonly toastSvc  = inject(ToastService);

    /** Config being edited, a clone of the instance config. */
    readonly config = linkedSignal(() => this.configSvc.dynamicConfig().clone());

    /** Data model for the config being edited. */
    readonly configEditModel = linkedSignal(() => this.config().toModel());

    /** Edit form. */
    readonly configEditForm = form(
        this.configEditModel,
        () => {
            // !!!
        },
        {submission: {action: f => this.submit(f)}});

    readonly saving = processingStatus();

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.configEditModel>>) {
        // Apply all changes to our (clone of the original) config
        this.config().updateFromModel(form().value());

        // Submit the config to the backend
        await this.saving.asPromise(this.api.configDynamicUpdate(this.config().items));

        // Reload the config
        this.configSvc.dynamicReload();

        // Add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Go back to the list
        await this.router.navigate([Paths.manage.config.dynamic]);
    }
}
