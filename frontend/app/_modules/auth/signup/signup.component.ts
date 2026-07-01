import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FieldTree, form, FormField, FormRoot } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faCheck } from '@fortawesome/free-solid-svg-icons';
import { processingStatus } from '../../../_utils/processing-status';
import { Paths } from '../../../_utils/consts';
import { ConfigService } from '../../../_services/config.service';
import { ApiGeneralService } from '../../../../generated-api';
import { ToastService } from '../../../_services/toast.service';
import { InstanceConfigItemKey } from '../../../_models/config';
import { SpinnerDirective } from '../../tools/_directives/spinner.directive';
import { FederatedLoginComponent } from '../federated-login/federated-login.component';
import { Schemas } from '../../../_utils/schemas';
import { ValidationErrorsDirective } from '../../tools/validation-errors/validation-errors.directive';
import { PasswordInputDirective } from '../../tools/password-input-new/password-input.directive';

@Component({
    selector: 'app-signup',
    templateUrl: './signup.component.html',
    imports: [
        FaIconComponent,
        RouterLink,
        SpinnerDirective,
        FederatedLoginComponent,
        FormRoot,
        FormField,
        ValidationErrorsDirective,
        PasswordInputDirective,
    ],
})
export class SignupComponent {

    private readonly router   = inject(Router);
    private readonly api      = inject(ApiGeneralService);
    private readonly toastSvc = inject(ToastService);
    private readonly cfgSvc   = inject(ConfigService);

    readonly isComplete = signal(false);
    readonly signupAllowed = computed<boolean>(() => !!this.cfgSvc.dynamicConfig()?.get(InstanceConfigItemKey.authSignupEnabled)?.val);

    readonly Paths = Paths;
    readonly submitting = processingStatus();

    readonly signupModel = signal({email: '', password: '', name: ''});

    readonly signupForm = form(
        this.signupModel,
        path => {
            Schemas.email(path.email);
            Schemas.strongPassword(path.password);
            Schemas.fullName(path.name);
        },
        {submission: {action: f => this.submit(f)}},
    );

    readonly tosUrl     = this.cfgSvc.staticConfig.termsOfServiceUrl;
    readonly privacyUrl = this.cfgSvc.staticConfig.privacyPolicyUrl;

    // Icons
    readonly faBan   = faBan;
    readonly faCheck = faCheck;

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.signupModel>>) {
        // Remove any toasts
        this.toastSvc.clear();

        // Submit the form
        const r = await firstValueFrom(this.api.authSignup({
                email:    form.email().value(),
                password: form.password().value(),
                name:     form.name().value(),
            })
            .pipe(this.submitting.processing()));

        // If there's no confirmation email expected, redirect the user to login at once
        if (r.isConfirmed) {
            await this.router.navigate([Paths.auth.login]);
            return;
        }

        // Show the info message otherwise
        this.isComplete.set(true);
    }
}
