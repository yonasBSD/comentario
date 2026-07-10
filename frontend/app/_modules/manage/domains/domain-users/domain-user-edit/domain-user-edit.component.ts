import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { disabled, FieldTree, form, FormField, FormRoot, LogicFn, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { ApiGeneralService, DomainUserRole } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { processingStatus } from '../../../../../_utils/processing-status';
import { Paths } from '../../../../../_utils/consts';
import { ToastService } from '../../../../../_services/toast.service';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { DomainUserRoleBadgeComponent } from '../../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { PrincipalService } from '../../../../../_services/principal.service';
import { resValue } from '../../../../../_utils/resource';
import { SubmitFormDirective } from '../../../../tools/_directives/submit-form.directive';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-domain-user-edit',
    templateUrl: './domain-user-edit.component.html',
    imports: [
        InfoBlockComponent,
        SpinnerDirective,
        InfoIconComponent,
        DomainUserRoleBadgeComponent,
        RouterLink,
        FormRoot,
        SubmitFormDirective,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainUserEditComponent {

    private readonly router            = inject(Router);
    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly toastSvc          = inject(ToastService);

    /** ID of the domain user to edit. */
    readonly id = input<string>();

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    /** The resource of the domain user in question. */
    readonly rsDomainUser = rxResource({
        params: () => this.id() && this.domainMeta().domain ? {id: this.id()!, domain: this.domainMeta().domain!} : undefined,
        stream: ({params}) => this.api.domainUserGet(params.id, params.domain.id!),
    });

    /** User's email. */
    readonly email = computed(() => resValue(this.rsDomainUser)?.user?.email);

    /** Whether the currently authenticated user edits themselves. */
    readonly selfUser = computed<boolean>(() => resValue(this.rsDomainUser)?.domainUser?.userId === this.principal()?.id);

    readonly domainUserEditModel = linkedSignal(() => {
        const du = resValue(this.rsDomainUser)?.domainUser;
        return {
            role:                du?.role ?? DomainUserRole.Commenter,
            notifyReplies:       !!du?.notifyReplies,
            notifyModerator:     !!du?.notifyModerator,
            notifyCommentStatus: !!du?.notifyCommentStatus,
            customName:          du?.customName ?? '',
        };
    });

    readonly domainUserEditForm = form(
        this.domainUserEditModel,
        path => {
            // Role: only a superuser is allowed to change it for themselves
            required(path.role);
            disabled(path.role, {when: () => this.selfUser() && !this.principal()?.isSuperuser});

            // Disable moderator controls unless the role is Moderator or Owner
            const hasNoModRole: LogicFn<any, boolean> =
                ({valueOf}) => valueOf(path.role) !== DomainUserRole.Owner && valueOf(path.role) !== DomainUserRole.Moderator;
            disabled(path.notifyModerator, {when: hasNoModRole});
            maxLength(path.customName, 63);
            disabled(path.customName, {when: hasNoModRole});
        },
        {submission: {action: f => this.submit(f)}});

    readonly saving  = processingStatus();

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.domainUserEditModel>>) {
        const du = resValue(this.rsDomainUser)?.domainUser;
        if (!du) {
            return;
        }

        // Submit the form
        await this.saving.asPromise(this.api.domainUserUpdate(du.userId, {domainId: du.domainId, ...form().value()}));

        // Add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Go back to the domain user properties
        await this.router.navigate([Paths.manage.domains, du.domainId, 'users', du.userId]);
    }
}
