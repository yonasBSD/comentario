import { Component, inject, OnInit, signal } from '@angular/core';
import { email, form, FormField, FormRoot, maxLength, minLength, required } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../_services/auth.service';
import { Paths } from '../../../_utils/consts';
import { processingStatus } from '../../../_utils/processing-status';
import { ToastService } from '../../../_services/toast.service';
import { SpinnerDirective } from '../../tools/_directives/spinner.directive';
import { FederatedLoginComponent } from '../federated-login/federated-login.component';
import { ValidatableDirective } from '../../tools/_directives/validatable.directive';
import { PasswordInputNewComponent } from '../../tools/password-input-new/password-input-new.component';
import { requiredPassword } from '../../../_utils/schemas';
import { ValidationErrorsComponent } from '../../tools/validation-errors/validation-errors.component';

@Component({
    selector: 'app-login',
    templateUrl: './login.component.html',
    imports: [
        SpinnerDirective,
        RouterLink,
        FederatedLoginComponent,
        ValidatableDirective,
        FormRoot,
        FormField,
        PasswordInputNewComponent,
        ValidationErrorsComponent,
    ],
})
export class LoginComponent implements OnInit {

    private readonly router   = inject(Router);
    private readonly authSvc  = inject(AuthService);
    private readonly toastSvc = inject(ToastService);

    private readonly emailConfirmed = inject(ActivatedRoute).snapshot.queryParamMap.has('confirmed');

    submitting = processingStatus();

    readonly Paths = Paths;

    readonly loginModel = signal({email: '', password: ''});
    readonly loginForm = form(
        this.loginModel,
        path => {
            required(path.email);
            email(path.email);
            minLength(path.email, 6);
            maxLength(path.email, 254);
            requiredPassword(path.password);
        },
        {
            submission: {
                action: async form => {
                    // Remove any toasts
                    this.toastSvc.clear();

                    // Submit the form
                    await firstValueFrom(this.authSvc.login(form.email().value(), form.password().value())
                        .pipe(this.submitting.processing()));

                        // Redirect to saved URL or the dashboard on success
                    await this.router.navigateByUrl(this.authSvc.afterLoginRedirectUrl || Paths.manage.dashboard);
                },
            },
        });

    ngOnInit(): void {
        // If there's the 'confirmed' parameter in the URL, display a toast
        if (this.emailConfirmed) {
            this.toastSvc.success('email-confirmed');
        }
    }
}
