import { Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { disabled, FieldTree, form, FormField, FormRoot, hidden, maxLength, required } from '@angular/forms/signals';
import { map } from 'rxjs/operators';
import { ApiGeneralService, User } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
import { ToastService } from '../../../../_services/toast.service';
import { Paths } from '../../../../_utils/consts';
import { ConfigService } from '../../../../_services/config.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { PrincipalService } from '../../../../_services/principal.service';
import { Schemas } from '../../../../_utils/schemas';
import { ValidationErrorsDirective } from '../../../tools/validation-errors/validation-errors.directive';
import { PasswordInputDirective } from '../../../tools/password-input/password-input.directive';
import { resValue } from '../../../../_utils/resource';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-user-edit',
    templateUrl: './user-edit.component.html',
    imports: [
        SpinnerDirective,
        InfoIconComponent,
        RouterLink,
        FormRoot,
        FormField,
        ValidationErrorsDirective,
        PasswordInputDirective,
        SubmitFormDirective,
    ],
})
export class UserEditComponent {

    private readonly router       = inject(Router);
    private readonly api          = inject(ApiGeneralService);
    private readonly principalSvc = inject(PrincipalService);
    private readonly toastSvc     = inject(ToastService);

    /** ID of the domain page to edit. */
    readonly id = input<string>();

    /** User being edited. */
    readonly rsUser = rxResource({
        params: () => this.id() ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.userGet(params.id).pipe(map(r => r.user)),
    });

    /** Whether the user is a federated one. */
    readonly isFederated = computed<boolean>(() => {
        const u = resValue(this.rsUser);
        return !!(u?.federatedIdP || u?.federatedSso);
    });

    /** Available interface languages. */
    readonly languages = inject(ConfigService).staticConfig.uiLanguages || [];

    /** Whether the currently authenticated user edits themselves. */
    readonly selfUser = computed<boolean>(() => resValue(this.rsUser)?.id === this.principalSvc.principal()?.id);

    readonly saving  = processingStatus();

    readonly userEditModel = linkedSignal(() => {
        const u = resValue(this.rsUser);
        return {
            name:       u?.name       ?? '',
            email:      u?.email      ?? '',
            password:   u?.password   ?? '',
            websiteUrl: u?.websiteUrl ?? '',
            langId:     u?.langId     ?? '',
            remarks:    u?.remarks    ?? '',
            confirmed:  !!u?.confirmed,
            superuser:  !!u?.isSuperuser,
        };
    });

    readonly userEditForm = form(
        this.userEditModel,
        path => {
            // Name: non-federated only
            Schemas.fullName(path.name);
            disabled(path.name, {when: this.isFederated});

            // Email: non-federated only
            Schemas.email(path.email);
            disabled(path.email, {when: this.isFederated});

            // Password: optional, hidden for federated
            Schemas.strongPassword(path.password, false);
            hidden(path.password, {when: this.isFederated});

            // Email: non-federated only
            Schemas.url(path.websiteUrl, false);
            disabled(path.websiteUrl, {when: this.isFederated});

            // Language, mandatory
            required(path.langId);

            // Remarks, optional
            maxLength(path.remarks, 4096);

            // Disable checkboxes when the user edits themselves
            disabled(path.confirmed, {when: this.selfUser});
            disabled(path.superuser, {when: this.selfUser});
        },
        {submission: {action: f => this.submit(f)}});

    constructor() {
        // Make sure the current user's language is also on the list, even if it's not directly supported (in which case
        // a reasonable fallback will be used)
        effect(() => {
            const langId = resValue(this.rsUser)?.langId;
            if (langId && !this.languages.find(l => l.id === langId)) {
                this.languages.splice(0, 0, {id: langId, nameNative: langId});
            }
        });
    }

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.userEditModel>>) {
        // Submit the form
        const v = form().value();
        const user: User = {
            langId:      v.langId,
            remarks:     v.remarks,
            confirmed:   this.selfUser() || v.confirmed,
            isSuperuser: this.selfUser() || v.superuser,
            ...(this.isFederated() ? {} : {email: v.email, name: v.name, websiteUrl: v.websiteUrl, password: v.password}),
        };
        const r = await this.saving.asPromise(this.api.userUpdate(this.rsUser.value()!.id!, {user}));

        // Add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Navigate to the user properties
        await this.router.navigate([Paths.manage.users, r.user!.id]);
    }
}
