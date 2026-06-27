import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, from, switchMap } from 'rxjs';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faTrashAlt, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Highlight } from 'ngx-highlightjs';
import { ApiGeneralService, Comment, Principal, User } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { processingStatus } from '../../../../../_utils/processing-status';
import { AnonymousUser, Paths } from '../../../../../_utils/consts';
import { CommentService } from '../../../_services/comment.service';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { ExternalLinkDirective } from '../../../../tools/_directives/external-link.directive';
import { CommentStatusBadgeComponent } from '../../../badges/comment-status-badge/comment-status-badge.component';
import { CheckmarkComponent } from '../../../../tools/checkmark/checkmark.component';
import { DatetimePipe } from '../../../_pipes/datetime.pipe';
import { UserLinkComponent } from '../../../user-link/user-link.component';
import { CountryNamePipe } from '../../../_pipes/country-name.pipe';
import { CopyTextDirective } from '../../../../tools/_directives/copy-text.directive';
import { NoDataComponent } from '../../../../tools/no-data/no-data.component';
import { DialogService } from '../../../_services/dialog.service';
import { PrincipalService } from '../../../../../_services/principal.service';

@Component({
    selector: 'app-comment-properties',
    templateUrl: './comment-properties.component.html',
    imports: [
        SpinnerDirective,
        FaIconComponent,
        ExternalLinkDirective,
        RouterLink,
        CommentStatusBadgeComponent,
        CheckmarkComponent,
        DatetimePipe,
        UserLinkComponent,
        CountryNamePipe,
        CopyTextDirective,
        NgbNavModule,
        Highlight,
        NoDataComponent,
    ],
})
export class CommentPropertiesComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly dialogService     = inject(DialogService);
    private readonly commentService    = inject(CommentService);

    /** Optional action extracted from query param. */
    private action = inject(ActivatedRoute).snapshot.queryParamMap.get('action') ?? undefined;

    /** ID of the comment to load properties for. */
    readonly id = input<string>();

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    /** Comment resource. */
    readonly rsComment = rxResource({
        params: () => this.id() && this.domainMeta()?.domain ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.commentGet(params.id),
    });

    /** The comment in question. */
    readonly comment = computed(() => this.rsComment.hasValue() ? this.rsComment.value().comment : undefined);

    /** The comment author (if any). */
    readonly commenter = computed(() => {
        if (!this.rsComment.hasValue()) {
            return undefined;
        }
        const c = this.rsComment.value().commenter;
        // If the comment is by an unregistered user, imitate the anonymous user
        if (!c && this.comment()?.userCreated === AnonymousUser.id) {
            return AnonymousUser;
        }
        return c;
    });

    /** Domain page the comment is on. */
    readonly page = computed(() => this.rsComment.hasValue() ? this.rsComment.value().page : undefined);

    /** User who moderated the comment. */
    readonly userModerated = computed(() =>
        this.rsComment.hasValue() ?
            this.fallbackToCurrent(this.rsComment.value().moderator, 'userModerated') :
            undefined);

    /** User who deleted the comment. */
    readonly userDeleted = computed(() =>
        this.rsComment.hasValue() ?
            this.fallbackToCurrent(this.rsComment.value().deleter, 'userDeleted') :
            undefined);

    /** User who edited the comment. */
    readonly userEdited = computed(() =>
        this.rsComment.hasValue() ?
            this.fallbackToCurrent(this.rsComment.value().editor, 'userEdited') :
            undefined);

    /** Link route for the commenter domain user. */
    readonly commenterRoute = computed<string[] | undefined>(() => {
        const meta = this.domainMeta();
        const commenter = this.commenter();
        const page = this.page();
        // If the user is Anonymous, there's no domain user, but superuser may see the user properties
        if (meta.canManageDomain && commenter && page) {
            if (commenter.id === AnonymousUser.id) {
                if (this.principal()?.isSuperuser) {
                    return [Paths.manage.users, commenter.id!];
                }

            // Non-anonymous existing user
            } else {
                return [Paths.manage.domains, page.domainId!, 'users', commenter.id!];
            }
        }
        return undefined;
    });

    /** Route for the property of the user who moderated the comment. */
    readonly userModeratedRoute = computed(() => this.routeForUser(this.userModerated()));

    /** Route for the property of the user who deleted the comment. */
    readonly userDeletedRoute = computed(() => this.routeForUser(this.userDeleted()));

    /** Route for the property of the user who edited the comment. */
    readonly userEditedRoute = computed(() => this.routeForUser(this.userEdited()));

    readonly Paths = Paths;
    readonly AnonymousUser = AnonymousUser;

    readonly deleting = processingStatus();
    readonly updating = processingStatus();

    // Icons
    readonly faCheck    = faCheck;
    readonly faTrashAlt = faTrashAlt;
    readonly faXmark    = faXmark;

    constructor() {
        // If there's a comment and an action, apply it
        const ref = effect(() => {
            if (this.comment() && this.action) {
                this.runAction();
            }

            // Only run this once
            ref.destroy();
        });
    }

    delete() {
        const c = this.comment();
        if (!c) {
            return;
        }

        // Show a confirmation dialog
        from(this.dialogService.confirm($localize`Are you sure you want to delete this comment?`, $localize`Delete comment`))
            // Run deletion when confirmed
            .pipe(switchMap(b => b ? this.api.commentDelete(c.id!).pipe(this.deleting.processing()): EMPTY))
            .subscribe(() => {
                this.rsComment.reload();
                this.commentService.refresh();
            });
    }

    moderate(approve: boolean) {
        const c = this.comment();
        if (!c) {
            return;
        }

        // If the comment is pending moderation, set to approved/rejected
        let pending = !!c.isPending;
        if (pending) {
            pending = false;

        // Comment is already approved/rejected. If the state stays the same, make the comment pending again
        } else if (c.isApproved === approve) {
            pending = true;
        }

        // Update the comment
        this.api.commentModerate(c.id!, {pending, approve})
            .pipe(this.updating.processing())
            .subscribe(() => {
                this.rsComment.reload();
                this.commentService.refresh();
            });
    }

    /**
     * Return a route for navigating to the given user's details, if possible.
     * @param user User or principal to get route for.
     * @private
     */
    private routeForUser(user?: User | Principal): string[] | undefined {
        // Only root can see user's properties
        return this.principal()?.isSuperuser && user ? [Paths.manage.users, user.id!] : undefined;
    }

    /**
     * Execute the action stored in the `action` property, then remove its value.
     * @private
     */
    private runAction() {
        switch (this.action) {
            case 'approve':
                if (this.comment()?.isPending) {
                    this.moderate(true);
                }
                break;

            case 'reject':
                if (this.comment()?.isPending) {
                    this.moderate(false);
                }
                break;

            case 'delete':
                if (!this.comment()?.isDeleted) {
                    this.delete();
                }
                break;
        }
    }

    /**
     * Return the given user, if any, falling back to the currently authenticated principal if the given comment
     * property matches our ID.
     * @param user User to test.
     * @param commentProp Name of then comment property that provides a user ID.
     * @private
     */
    private fallbackToCurrent(user: User | undefined, commentProp: keyof Comment): User | Principal | undefined {
        if (!user) {
            const p = this.principal();
            if (p && this.comment()?.[commentProp] === p.id) {
                return p;
            }
        }
        return user;
    }
}
