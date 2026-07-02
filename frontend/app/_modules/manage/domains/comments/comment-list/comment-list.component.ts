import { Component, computed, effect, inject, input, linkedSignal, ResourceSnapshot } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faQuestion, faTrashAlt, faXmark } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, Comment, Commenter, CommentList200Response } from '../../../../../../generated-api';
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

    /** Resource for the current comment page. */
    readonly rsCommentsPage = rxResource({
        params: () => {
            const p = this.principal();
            const d = this.domainMeta().domain;
            if (!p || !d) {
                return undefined;
            }
            const isMod  = this.domainMeta().canModerateDomain;
            return {
                domainId: d.id!,
                pageId:   this.pageId(),
                pageNum:  this.pageNum(),
                isMod,
                // If no user explicitly provided and the current user isn't a moderator, limit the comment list to
                // their comments only
                userId:   this.userId() || (isMod ? undefined : p.id),
                filter:   this.filter(),
                sort:     this.sort.spec(),
            };
        },
        stream: ({params}) => this.api.commentList(
            params.domainId,
            params.pageId,
            params.userId,
            !params.isMod || params.filter.approved,
            !params.isMod || params.filter.pending,
            !params.isMod || params.filter.rejected,
            !params.isMod || params.filter.deleted,
            params.filter.pattern,
            params.pageNum,
            params.sort.property,
            params.sort.descending),
        defaultValue: {comments: [], commenters: []},
    });

    readonly commentUpdating = processingStatus();

    /** Loaded list of comments. */
    readonly comments = linkedSignal<ResourceSnapshot<CommentList200Response>, Comment[]>({
        source:      this.rsCommentsPage.snapshot,
        computation: (snap, prev) => {
            const r: Comment[] = [];

            // Reset the list on the first page, otherwise reuse the existing list unless there was an error
            if (this.pageNum() > 1 && prev && prev.source.status !== 'error') {
                r.push(...prev.value);
            }

            // Append the current value if loading has finished
            if (snap.status === 'resolved' && snap.value.comments) {
                r.push(...snap.value.comments);
            }
            return r;
        },
    });

    /** Loaded commenters, as a map (user ID => commenter). */
    readonly commenters = linkedSignal<ResourceSnapshot<CommentList200Response>, Map<string, Commenter>>({
        source:      this.rsCommentsPage.snapshot,
        computation: (snap, prev) => {
            // Empty the map on the first page, otherwise reuse the existing values
            const r = this.pageNum() > 1 && prev?.value ? prev.value : new Map<string, Commenter>();

            // Otherwise complete it with added records
            if (snap.status === 'resolved') {
                snap.value?.commenters?.forEach(cr => r.set(cr.id!, cr));
            }
            return r;
        },
    });

    /** Whether there are more results to load. */
    readonly canLoadMore = computed<boolean>(() => this.rsCommentsPage.hasValue() && this.configSvc.canLoadMore(this.rsCommentsPage.value().comments));

    readonly Paths = Paths;

    // Icons
    readonly faCheck    = faCheck;
    readonly faQuestion = faQuestion;
    readonly faTrashAlt = faTrashAlt;
    readonly faXmark    = faXmark;

    constructor() {
        // If the user is not a moderator, disable the status filter
        effect(() =>
            Utils.enableControls(
                this.domainMeta().canModerateDomain,
                this.filterForm.controls.approved,
                this.filterForm.controls.pending,
                this.filterForm.controls.rejected,
                this.filterForm.controls.deleted));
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
                    this.comments.update(items => items.filter(item => item.id !== c.id));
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
}
