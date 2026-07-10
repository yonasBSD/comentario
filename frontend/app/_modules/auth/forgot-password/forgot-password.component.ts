import { Component, inject, signal } from '@angular/core';
import { FieldTree, form, FormField, FormRoot } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { processingStatus } from '../../../_utils/processing-status';
import { ToastService } from '../../../_services/toast.service';
import { ApiGeneralService } from '../../../../generated-api';
import { SpinnerDirective } from '../../tools/_directives/spinner.directive';
import { Schemas } from '../../../_utils/schemas';
import { ValidationErrorsDirective } from '../../tools/validation-errors/validation-errors.directive';
import { SubmitFormDirective } from '../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-forgot-password',
    templateUrl: './forgot-password.component.html',
    imports: [
        SpinnerDirective,
        FormRoot,
        FormField,
        ValidationErrorsDirective,
        SubmitFormDirective,
    ],
})
export class ForgotPasswordComponent {

    private readonly router   = inject(Router);
    private readonly toastSvc = inject(ToastService);
    private readonly api      = inject(ApiGeneralService);

    readonly submitting = processingStatus();

    readonly forgotPasswordModel = signal({email: ''});

    readonly forgotPasswordForm = form(
        this.forgotPasswordModel,
        path => Schemas.email(path.email),
        {submission: {action: f => this.submit(f)}});

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.forgotPasswordModel>>) {
        // Submit the reset request
        await this.submitting.asPromise(this.api.authPwdResetSendEmail(form().value()));

        // Add a success toast
        this.toastSvc.success({messageId: 'pwd-reset-email-sent', keepOnRouteChange: true});

        // Go home
        await this.router.navigate(['/']);
    }
}
