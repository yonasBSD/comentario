import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FieldTree, form, FormField, FormRoot } from '@angular/forms/signals';
import { processingStatus } from '../../../../_utils/processing-status';
import { ToastService } from '../../../../_services/toast.service';
import { ApiGeneralService } from '../../../../../generated-api';
import { Paths } from '../../../../_utils/consts';
import { AuthService } from '../../../../_services/auth.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { Schemas } from '../../../../_utils/schemas';
import { ValidationErrorsDirective } from '../../../tools/validation-errors/validation-errors.directive';
import { PasswordInputDirective } from '../../../tools/password-input/password-input.directive';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-email-update',
    templateUrl: './email-update.component.html',
    imports: [
        RouterLink,
        SpinnerDirective,
        FormRoot,
        FormField,
        ValidationErrorsDirective,
        PasswordInputDirective,
        SubmitFormDirective,
    ],
})
export class EmailUpdateComponent {

    private readonly router   = inject(Router);
    private readonly toastSvc = inject(ToastService);
    private readonly api      = inject(ApiGeneralService);
    private readonly authSvc  = inject(AuthService);

    /** Whether the form has been submitted and an email confirmation is expected. */
    readonly submitted = signal(false);

    readonly submitting = processingStatus();

    readonly emailUpdateModel = signal({email: '', password: ''});

    readonly emailUpdateForm = form(
        this.emailUpdateModel,
        path => {
            Schemas.email(path.email);
            Schemas.password(path.password);
        },
        {submission: {action: f => this.submit(f)}},
    );

    readonly Paths = Paths;

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.emailUpdateModel>>) {
        // Submit the form
        const r = await this.submitting.asPromise(this.api.curUserEmailUpdateRequest(form().value()));

        // If the user has to confirm the new email first
        if (r?.confirmationExpected) {
            this.submitted.set(true);
            return;
        }

        // The email has been changed right away: add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Reload the principal
        this.authSvc.update();

        // Go back to the login page
        await this.router.navigate([Paths.manage.account.profile]);
    }
}
