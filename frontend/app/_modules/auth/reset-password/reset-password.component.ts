import { Component, inject, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FieldTree, form, FormField, FormRoot } from '@angular/forms/signals';
import { processingStatus } from '../../../_utils/processing-status';
import { ApiGeneralService, Configuration } from '../../../../generated-api';
import { Paths } from '../../../_utils/consts';
import { ToastService } from '../../../_services/toast.service';
import { SpinnerDirective } from '../../tools/_directives/spinner.directive';
import { Schemas } from '../../../_utils/schemas';
import { PasswordInputDirective } from '../../tools/password-input/password-input.directive';
import { ValidationErrorsDirective } from '../../tools/validation-errors/validation-errors.directive';
import { SubmitFormDirective } from '../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-reset-password',
    templateUrl: './reset-password.component.html',
    imports: [
        SpinnerDirective,
        FormRoot,
        PasswordInputDirective,
        ValidationErrorsDirective,
        FormField,
        SubmitFormDirective,
    ],
})
export class ResetPasswordComponent implements OnDestroy {

    private readonly router = inject(Router);
    private readonly toastSvc = inject(ToastService);
    private readonly api = inject(ApiGeneralService);
    private readonly apiConfig = inject(Configuration);

    readonly submitting = processingStatus();

    readonly resetPasswordModel = signal({password: ''});

    readonly resetPasswordForm = form(
        this.resetPasswordModel,
        path => Schemas.strongPassword(path.password),
        {submission: {action: f => this.submit(f)}});

    constructor() {
        // Set the auth token in the API config to be used for the password change
        this.apiConfig.credentials.token = this.router.currentNavigation()?.extras?.state?.token;
    }

    ngOnDestroy(): void {
        // Remove any reset token on exit
        delete this.apiConfig.credentials.token;
    }

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.resetPasswordModel>>) {
        // Submit the form
        await this.submitting.asPromise(this.api.authPwdResetChange(form().value()));

        // Add a success toast
        this.toastSvc.success({messageId: 'password-changed', keepOnRouteChange: true});

        // Go back to the login page
        await this.router.navigate([Paths.auth.login]);
    }
}
