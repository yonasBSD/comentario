import { Component, effect, inject, input, linkedSignal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faQuestion, faTrashAlt, faXmark } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, Comment, Commenter } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ConfigService } from '../../../../../_services/config.service';
import { Sort } from '../../../_models/sort';
import { processingStatus } from '../../../../../_utils/processing-status';
import { Utils } from '../../../../../_utils/utils';
import { Paths } from '../../../../../_utils/consts';
import { CommentService } from '../../../_services/comment.service';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { SortSelectorComponent } from '../../../sort-selector/sort-selector.component';
import { SortPropertyComponent } from '../../../sort-selector/sort-property/sort-property.component';
import { UserLinkComponent } from '../../../user-link/user-link.component';
import { CommentStatusBadgeComponent } from '../../../badges/comment-status-badge/comment-status-badge.component';
import { ExternalLinkDirective } from '../../../../tools/_directives/external-link.directive';
import { DatetimePipe } from '../../../_pipes/datetime.pipe';
import { ConfirmDirective } from '../../../../tools/_directives/confirm.directive';
import { ListFooterComponent } from '../../../../tools/list-footer/list-footer.component';
import { LoaderDirective } from '../../../../tools/_directives/loader.directive';
import { ViewFilterSortService } from '../../../../../_services/view-filter-sort.service';
import { PrincipalService } from '../../../../../_services/principal.service';

/** Criteria used to filter the list. */
interface CommentListFilter {
    /** Whether to display approved comments. */
    approved: boolean;
    /** Whether to display pending comments. */
    pending: boolean;
    /** Whether to display rejected comments. */
    rejected: boolean;
    /** Whether to display deleted comments. */
    deleted: boolean;
    /** Search substring. */
    pattern?: string;
}

@Component({
    selector: 'app-comment-list',
    templateUrl: './comment-list.component.html',
    imports: [
        InfoBlockComponent,
        ReactiveFormsModule,
        SortSelectorComponent,
        SortPropertyComponent,
        FaIconComponent,
        RouterLink,
        UserLinkComponent,
        CommentStatusBadgeComponent,
        ExternalLinkDirective,
        DatetimePipe,
        ConfirmDirective,
        ListFooterComponent,
        LoaderDirective,
    ],
})
export class CommentListComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly configSvc         = inject(ConfigService);
    private readonly commentService    = inject(CommentService);

    /** Optional page ID to load comments for. If not provided, all comments for the current domain will be loaded. */
    readonly pageId = input<string>();

    /** Optional user ID to load comments for. If not provided, comments by all users will be loaded. */
    readonly userId = input<string>();

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    /** Sort used for ordering items. */
    readonly sort = new Sort(['created', 'score'], 'created', true);

    readonly commentsLoading = processingStatus();
    readonly commentUpdating = processingStatus();

    readonly filterForm = inject(FormBuilder).nonNullable.group({
        approved: true,
        pending:  true,
        rejected: true,
        deleted:  false,
        pattern:  '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<CommentListFilter>('commentList', this.filterForm, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Loaded list of comments. */
    readonly comments: Comment[] = [];

    /** Whether there are more results to load. */
    canLoadMore = true;

    /** Loaded commenters. */
    readonly commenters = new Map<string, Commenter>();

    readonly Paths = Paths;

    // Icons
    readonly faCheck    = faCheck;
    readonly faQuestion = faQuestion;
    readonly faTrashAlt = faTrashAlt;
    readonly faXmark    = faXmark;

    constructor() {
        // If the user is not a moderator, disable the status filter
        effect(() => {
            Utils.enableControls(
                this.domainMeta().canModerateDomain,
                this.filterForm.controls.approved,
                this.filterForm.controls.pending,
                this.filterForm.controls.rejected,
                this.filterForm.controls.deleted);
        });

        // Reload on sort/filter/page changes
        effect(() => this.reload());
    }

    loadMore() {
        this.pageNum.update(i => i+1);
    }

    deleteComment(c: Comment) {
        // Delete the comment
        this.api.commentDelete(c.id!)
            .pipe(this.commentUpdating.processing())
            .subscribe(() => {
                // If deleted comments are to be shown, mark comment deleted
                if (!this.domainMeta().canModerateDomain || this.filterForm.controls.deleted.value) {
                    c.isDeleted = true;
                    c.html = '';

                // Remove the comment from the list otherwise
                } else {
                    const i = this.comments.findIndex(item => item.id === c.id);
                    if (i >= 0) {
                        this.comments.splice(i, 1);
                    }
                }

                // Poke the comment service
                this.commentService.refresh();
            });
    }

    moderateComment(e: Event, c: Comment, approve: boolean) {
        // Do not propagate the click to prevent navigating into comment properties
        e.stopPropagation();
        e.preventDefault();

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
            .pipe(this.commentUpdating.processing())
            .subscribe(() => {
                c.isPending  = pending;
                c.isApproved = approve;

                // Poke the comment service
                this.commentService.refresh();
            });
    }

    filterAll() {
        this.filterForm.setValue({
            approved: true,
            pending:  true,
            rejected: true,
            deleted:  true,
            pattern:  '',
        });
    }

    filterPending() {
        this.filterForm.setValue({
            approved: false,
            pending:  true,
            rejected: false,
            deleted:  false,
            pattern:  '',
        });
    }

    filterUndeleted() {
        this.filterForm.setValue({
            approved: true,
            pending:  true,
            rejected: true,
            deleted:  false,
            pattern:  '',
        });
    }

    /**
     * Reload the comment list.
     * @private
     */
    private reload() {
        // Nothing can be loaded unless there's a user and a domain is selected
        const meta = this.domainMeta();
        const principal = this.principal();
        const domain = meta.domain;
        if (!principal || !domain) {
            return;
        }

        // Reset the list on the first page
        const pageNum = this.pageNum();
        if (pageNum === 1) {
            this.comments.splice(0);
            this.commenters.clear();
        }

        // Load comment list
        const filter = this.filter();
        const sort   = this.sort.spec();
        const isMod  = meta.canModerateDomain;
        this.api.commentList(
                domain.id!,
                this.pageId(),
                // If no user explicitly provided and the current user isn't a moderator, limit the comment list to their
                // comments only
                this.userId() || (isMod ? undefined : principal.id),
                !isMod || filter.approved,
                !isMod || filter.pending,
                !isMod || filter.rejected,
                !isMod || filter.deleted,
                filter.pattern,
                pageNum,
                sort.property,
                sort.descending)
            .pipe(this.commentsLoading.processing())
            .subscribe(r => {
                if (r.comments) {
                    this.comments.push(...r.comments);
                }
                this.canLoadMore = this.configSvc.canLoadMore(r.comments);

                // Make a map of user ID => commenter
                r.commenters?.forEach(cr => this.commenters.set(cr.id!, cr));
            });
    }
}
