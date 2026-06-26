import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UntilDestroy } from '@ngneat/until-destroy';
import { ApiGeneralService, DomainUserRole } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { processingStatus } from '../../../../../_utils/processing-status';
import { Paths } from '../../../../../_utils/consts';
import { ToastService } from '../../../../../_services/toast.service';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { DomainUserRoleBadgeComponent } from '../../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { ValidatableDirective } from '../../../../tools/_directives/validatable.directive';
import { Utils } from '../../../../../_utils/utils';
import { PrincipalService } from '../../../../../_services/principal.service';

@UntilDestroy()
@Component({
    selector: 'app-domain-user-edit',
    templateUrl: './domain-user-edit.component.html',
    imports: [
        InfoBlockComponent,
        ReactiveFormsModule,
        SpinnerDirective,
        InfoIconComponent,
        DomainUserRoleBadgeComponent,
        RouterLink,
        ValidatableDirective,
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
    readonly email = computed(() => this.rsDomainUser.hasValue() ? this.rsDomainUser.value().user?.email : undefined);

    readonly loading = processingStatus();
    readonly saving  = processingStatus();
    readonly form = inject(FormBuilder).nonNullable.group({
        role:                [DomainUserRole.Commenter as DomainUserRole, [Validators.required]],
        notifyReplies:       false,
        notifyModerator:     [{value: false, disabled: true}],
        notifyCommentStatus: false,
        customName:          [{value: '', disabled: true}, [Validators.maxLength(63)]],
    });

    constructor() {
        // Load the domain user initially
        const ref = effect(() => {
            if (!this.rsDomainUser.hasValue()) {
                return;
            }

            const du = this.rsDomainUser.value().domainUser!;
            this.form.setValue({
                role:                du.role,
                notifyReplies:       du.notifyReplies,
                notifyModerator:     du.notifyModerator,
                notifyCommentStatus: du.notifyCommentStatus,
                customName:          du.customName || '',
            });

            // Only superuser can change their own role
            const principal = this.principal();
            if (du.userId === principal?.id && !principal?.isSuperuser) {
                this.form.controls.role.disable();
            }

            // Only run once
            ref.destroy();
        });

        // Enable moderator controls for moderators/owners only
        this.form.controls.role.valueChanges.subscribe(r =>
            Utils.enableControls(
                r === DomainUserRole.Owner || r === DomainUserRole.Moderator,
                this.form.controls.notifyModerator,
                this.form.controls.customName));
    }

    submit() {
        // Mark all controls touched to display validation results
        this.form.markAllAsTouched();

        // Submit the form if it's valid
        if (this.rsDomainUser.hasValue() && this.form.valid) {
            const du = this.rsDomainUser.value().domainUser!;
            const val = {role: du.role, ...this.form.value};
            this.api.domainUserUpdate(
                    du.userId,
                    {
                        domainId:            du.domainId,
                        role:                val.role,
                        notifyReplies:       val.notifyReplies,
                        notifyModerator:     val.notifyModerator,
                        notifyCommentStatus: val.notifyCommentStatus,
                        customName:          val.customName,
                    })
                .pipe(this.saving.processing())
                .subscribe(() => {
                    // Add a success toast
                    this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});
                    // Go back to the domain user properties
                    this.router.navigate([Paths.manage.domains, du.domainId, 'users', du.userId]);
                });
        }
    }
}
