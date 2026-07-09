import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { disabled, form, FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faCalendarXmark, faEdit, faLockOpen, faTrashAlt } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, Domain, UserSession } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { ToastService } from '../../../../_services/toast.service';
import { Utils } from '../../../../_utils/utils';
import { ConfigService } from '../../../../_services/config.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ConfirmDirective } from '../../../tools/_directives/confirm.directive';
import { UserDetailsComponent } from '../user-details/user-details.component';
import { AttributeTableComponent } from '../../attribute-table/attribute-table.component';
import { DomainUserRoleBadgeComponent } from '../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { ListFooterComponent } from '../../../tools/list-footer/list-footer.component';
import { InfoBlockComponent } from '../../../tools/info-block/info-block.component';
import { DatetimePipe } from '../../_pipes/datetime.pipe';
import { NoDataComponent } from '../../../tools/no-data/no-data.component';
import { PrincipalService } from '../../../../_services/principal.service';
import { paged, resValue } from '../../../../_utils/resource';

interface WipeCommentsData {
    /** Whether to mark all comments as deleted. */
    deleteComments: boolean;
    /** Whether to definitively delete all comments. */
    purgeComments: boolean;
}

@Component({
    selector: 'app-user-properties',
    templateUrl: './user-properties.component.html',
    imports: [
        SpinnerDirective,
        FaIconComponent,
        ConfirmDirective,
        UserDetailsComponent,
        AttributeTableComponent,
        RouterLink,
        DomainUserRoleBadgeComponent,
        ListFooterComponent,
        InfoBlockComponent,
        DatetimePipe,
        NoDataComponent,
        FormField,
        FormField,
    ],
})
export class UserPropertiesComponent {

    private readonly router    = inject(Router);
    private readonly api       = inject(ApiGeneralService);
    private readonly toastSvc  = inject(ToastService);
    private readonly configSvc = inject(ConfigService);

    private readonly principal = inject(PrincipalService).principal;

    /** ID of the user to display properties for. */
    readonly id = input<string>();

    /** Resource for the user in question. */
    readonly rsUser = rxResource({
        params: () => this.id() ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.userGet(params.id),
    });

    /** User in question, whose properties are displayed. */
    readonly user = computed(() => resValue(this.rsUser)?.user);

    /** Selected user's attributes. */
    readonly userAttrs = computed(() => Utils.sortByKey(resValue(this.rsUser)?.attributes as Record<string, string> | undefined));

    /** Domain users for the selected user. */
    readonly domainUsers = computed(() => resValue(this.rsUser)?.domainUsers);

    /** Domains of domainUsers. */
    readonly domains = computed<Map<string, Domain>>(() => new Map<string, Domain>(resValue(this.rsUser)?.domains?.map(d => [d.id!, d])));

    /** Whether the user is the currently authenticated principal. */
    readonly isSelf = computed(() => this.id() && this.id() === this.principal()?.id);

    readonly Paths = Paths;

    readonly unlocking        = processingStatus();
    readonly banning          = processingStatus();
    readonly deleting         = processingStatus();
    readonly expiringSessions = processingStatus();

    /** Model for the Ban user and the Delete user confirmation dialogs. */
    readonly wipeCommentsModel = signal<WipeCommentsData>({deleteComments: false, purgeComments: false});

    /** Form for the Ban user and the Delete user confirmation dialogs. */
    readonly wipeCommentsForm = form(
        this.wipeCommentsModel,
        path => disabled(path.purgeComments, {when: ({valueOf}) => !valueOf(path.deleteComments)}));

    // Icons
    readonly faBan           = faBan;
    readonly faCalendarXmark = faCalendarXmark;
    readonly faEdit          = faEdit;
    readonly faLockOpen      = faLockOpen;
    readonly faTrashAlt      = faTrashAlt;

    /** Last loaded session list page number. */
    private readonly sessionsPageNum = signal(1);

    /** Resource for the last requested sessions page. */
    readonly rsSessionsPage = rxResource({
        params:       () => this.id() ? {id: this.id()!, pageNum: this.sessionsPageNum()} : undefined,
        stream:       ({params}) => this.api.userSessionList(params.id, params.pageNum),
        defaultValue: [],
    });

    /** Loaded list of sessions. */
    readonly sessions = paged(this.rsSessionsPage.snapshot, this.sessionsPageNum, v => v);

    /** Whether there are more sessions to load. */
    readonly sessionsCanLoadMore = computed(() => this.configSvc.canLoadMore(resValue(this.rsSessionsPage)));

    toggleBan() {
        const u = this.user();
        if (u) {
            const ban = !u.banned;
            const vals = this.wipeCommentsModel();
            this.api.userBan(u.id!, {ban, deleteComments: vals.deleteComments, purgeComments: vals.purgeComments})
                .pipe(this.banning.processing())
                .subscribe(r => {
                    // Reload the user
                    this.rsUser.reload();

                    // Reset the form
                    this.wipeCommentsModel.set({deleteComments: false, purgeComments: false});
                    this.wipeCommentsForm().reset();

                    // Add a success toast
                    this.toastSvc.success({
                        messageId: ban ? 'user-is-banned' : 'user-is-unbanned',
                        details:   ban && vals.deleteComments ? $localize`${r.countDeletedComments} comments have been deleted` : undefined,
                    });
                });
        }
    }

    delete() {
        const u = this.user();
        if (u) {
            const vals = this.wipeCommentsModel();
            this.api.userDelete(u.id!, vals)
                .pipe(this.deleting.processing())
                .subscribe(r => {
                    // Add a success toast
                    this.toastSvc.success({
                        messageId:         'user-is-deleted',
                        details:           vals.deleteComments ? $localize`${r.countDeletedComments} comments have been deleted` : undefined,
                        keepOnRouteChange: true,
                    });

                    // Navigate to the user list
                    this.router.navigate([Paths.manage.users]);
                });
        }
    }

    loadMoreSessions() {
        this.sessionsPageNum.update(i => i+1);
    }

    expireSessions() {
        const id = this.id();
        if (id) {
            this.api.userSessionsExpire(id)
                .pipe(this.expiringSessions.processing())
                .subscribe(() => {
                    this.sessionsPageNum.set(1);
                    this.rsSessionsPage.reload();
                });
        }
    }

    /**
     * Return whether the given session has expired.
     */
    isSessionExpired(us: UserSession): boolean {
        return new Date(us.expiresTime).getTime() < new Date().getTime();
    }

    /**
     * Unlock the current user.
     */
    unlock() {
        const id = this.id();
        if (id) {
            this.api.userUnlock(id)
                .pipe(this.unlocking.processing())
                .subscribe(() => {
                    // Reload the user
                    this.rsUser.reload();

                    // Add a success toast
                    this.toastSvc.success('user-is-unlocked');
                });
        }
    }
}
