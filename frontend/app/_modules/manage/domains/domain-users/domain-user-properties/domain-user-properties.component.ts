import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { combineLatestWith, EMPTY, switchMap } from 'rxjs';
import { UntilDestroy } from '@ngneat/until-destroy';
import { disabled, form, FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEdit, faTrashAlt } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, DomainUser, User } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { processingStatus } from '../../../../../_utils/processing-status';
import { Paths } from '../../../../../_utils/consts';
import { ToastService } from '../../../../../_services/toast.service';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { ConfirmDirective } from '../../../../tools/_directives/confirm.directive';
import { DomainUserRoleBadgeComponent } from '../../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { CheckmarkComponent } from '../../../../tools/checkmark/checkmark.component';
import { DatetimePipe } from '../../../_pipes/datetime.pipe';
import { UserDetailsComponent } from '../../../users/user-details/user-details.component';
import { CommentListComponent } from '../../comments/comment-list/comment-list.component';
import { NoDataComponent } from '../../../../tools/no-data/no-data.component';
import { PrincipalService } from '../../../../../_services/principal.service';

/**
 * Object combining a domain user and a corresponding user; is implemented by the domainUserGet()'s response.
 */
interface UserDomainUser {
    user?: User;
    domainUser?: DomainUser;
}

interface WipeCommentsData {
    /** Whether to mark all user's comments in the domain as deleted. */
    deleteComments: boolean;
    /** Whether to definitively delete all user's comments in the domain. */
    purgeComments: boolean;
}

@UntilDestroy()
@Component({
    selector: 'app-domain-user-properties',
    templateUrl: './domain-user-properties.component.html',
    imports: [
        SpinnerDirective,
        ConfirmDirective,
        FaIconComponent,
        DomainUserRoleBadgeComponent,
        CheckmarkComponent,
        DatetimePipe,
        UserDetailsComponent,
        CommentListComponent,
        NoDataComponent,
        RouterLink,
        FormField,
    ],
})
export class DomainUserPropertiesComponent {

    private readonly router   = inject(Router);
    private readonly api      = inject(ApiGeneralService);
    private readonly toastSvc = inject(ToastService);

    /** ID of the domain user to display properties for. */
    readonly id = input<string>();

    /** The current domain/user metadata. */
    readonly domainMeta = inject(DomainSelectorService).domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    /** The domain user in question, and the corresponding user. */
    readonly userDomainUser = toSignal<UserDomainUser>(
        toObservable(this.domainMeta)
            .pipe(
                combineLatestWith(toObservable(this.id)),
                switchMap(([meta, id]) => meta && id ?
                    this.api.domainUserGet(id, meta.domain!.id!).pipe(this.loading.processing()) :
                    EMPTY)));

    /** Whether the currently authenticated principal is a superuser. */
    readonly isSuperuser = computed<boolean>(() => !!this.principal()?.isSuperuser);

    /** Whether the domain user in question is the currently authenticated principal. */
    readonly isSelf = computed<boolean>(() => this.userDomainUser()?.domainUser?.userId === this.principal()?.id);

    /** Whether the Delete domain user button is to be disabled. */
    readonly deleteDisabled = computed<boolean>(() =>
        !!this.userDomainUser()?.user?.systemAccount || (this.isSelf() && !this.isSuperuser()));

    readonly Paths = Paths;
    readonly loading  = processingStatus();
    readonly deleting = processingStatus();

    /** Model for the Delete domain user confirmation dialog. */
    readonly wipeCommentsModel = signal<WipeCommentsData>({deleteComments: false, purgeComments: false});

    /** Form for the Delete domain user confirmation dialog. */
    readonly wipeCommentsForm = form(
        this.wipeCommentsModel,
        path => disabled(path.purgeComments, {when: ({valueOf}) => !valueOf(path.deleteComments)}));

    // Icons
    readonly faEdit     = faEdit;
    readonly faTrashAlt = faTrashAlt;

    /**
     * Delete the domain user, unlinking them from the domain.
     */
    delete() {
        const du = this.userDomainUser()?.domainUser;
        if (du) {
            const vals = this.wipeCommentsModel();
            this.api.domainUserDelete(du.userId, {domainId: du.domainId, ...vals})
                .pipe(this.deleting.processing())
                .subscribe(r => {
                    // Add a success toast
                    this.toastSvc.success({
                        messageId:         'domain-user-deleted',
                        details:           vals.deleteComments ? $localize`${r.countDeletedComments} comments have been deleted` : undefined,
                        keepOnRouteChange: true,
                    });

                    // Navigate to the domain user list
                    this.router.navigate([Paths.manage.domains, du.domainId, 'users']);
                });
        }
    }
}
