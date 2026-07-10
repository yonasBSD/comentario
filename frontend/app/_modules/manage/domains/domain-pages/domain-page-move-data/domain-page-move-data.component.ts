import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FieldTree, form, FormField, FormRoot, validate } from '@angular/forms/signals';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, filter, mergeWith, OperatorFunction, Subject, switchMap } from 'rxjs';
import { map } from 'rxjs/operators';
import { NgbTypeahead } from '@ng-bootstrap/ng-bootstrap';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { processingStatus } from '../../../../../_utils/processing-status';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { ApiGeneralService, DomainPage } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { DatetimePipe } from '../../../_pipes/datetime.pipe';
import { DialogService } from '../../../_services/dialog.service';
import { ToastService } from '../../../../../_services/toast.service';
import { Paths } from '../../../../../_utils/consts';
import { Utils } from '../../../../../_utils/utils';
import { resValue } from '../../../../../_utils/resource';
import { SubmitFormDirective } from '../../../../tools/_directives/submit-form.directive';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@Component({
    selector: 'app-domain-page-move-data',
    templateUrl: './domain-page-move-data.component.html',
    imports: [
        InfoBlockComponent,
        SpinnerDirective,
        NgbTypeahead,
        RouterLink,
        DecimalPipe,
        DatetimePipe,
        NgTemplateOutlet,
        FaIconComponent,
        FormRoot,
        SubmitFormDirective,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainPageMoveDataComponent {

    private readonly router    = inject(Router);
    private readonly api       = inject(ApiGeneralService);
    private readonly dialogSvc = inject(DialogService);
    private readonly toastSvc  = inject(ToastService);

    /** ID of the source domain page. */
    readonly id = input<string>();

    /** Current domain signal. */
    readonly domain = inject(DomainSelectorService).domain;

    /** Current domain ID. */
    readonly domainId = computed(() => this.domain()?.id);

    /** Resource of the source domain page. */
    readonly rsSourcePage = rxResource({
        params: () => this.id() ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.domainPageGet(params.id).pipe(map(r => r.page)),
    });

    /** Source page. */
    readonly sourcePage = computed(() => resValue(this.rsSourcePage));

    /** Source page URL. */
    readonly sourcePageUrl = computed(() => {
        const du = this.domain()?.rootUrl;
        const pu = this.sourcePage()?.path;
        return du && pu ? Utils.joinUrl(du, pu) : undefined;
    });

    readonly moveDataModel = signal({targetPage: null as DomainPage | null});

    readonly moveDataForm = form(
        this.moveDataModel,
        path => {
            validate(
                path.targetPage,
                ({value}) => value()?.id ? null : {kind: 'targetPage', message: $localize`Please select a value.`});
        },
        {submission: {action: f => this.submit(f)},
    });

    /** Target page URL. */
    readonly targetPageUrl = computed(() => {
        const du = this.domain()?.rootUrl;
        const pu = this.moveDataModel().targetPage?.path;
        return du && pu ? Utils.joinUrl(du, pu) : undefined;
    });

    /** Target typeahead instance. */
    readonly targetTypeahead = viewChild<NgbTypeahead>('targetTypeahead');

    /** Typeahead input focus events. */
    readonly targetFocus = new Subject<string>();

    /** Typeahead input click events. */
    readonly targetClick = new Subject<string>();

    /** Typeahead search operator. */
    readonly targetSearch: OperatorFunction<string, DomainPage[]> = search$ =>
        search$.pipe(
            debounceTime(500),
            distinctUntilChanged(),
            // Also search on focus or click (with popup closed) to make the popup open
            mergeWith(this.targetFocus, this.targetClick.pipe(filter(() => !this.targetTypeahead()?.isPopupOpen()))),
            switchMap(s => {
                const dId = this.domainId();
                const srcId = this.sourcePage()?.id;
                if (dId && srcId) {
                    return this.api.domainPageList(this.domainId()!, s, 1, 'path', false)
                        // Exclude the source page from the list of possible targets
                        .pipe(map(r => r.pages?.filter(p => p.id !== srcId) ?? []));
                }
                return [];
            }));

    /** Typeahead input formatter. */
    readonly pageInputFormatter = (page: DomainPage) => page.path;

    readonly submitting = processingStatus();

    // Icons
    readonly faUpRightFromSquare = faUpRightFromSquare;

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.moveDataModel>>) {
        // Make sure there are source and target pages
        const srcPage = this.sourcePage();
        const tgtPage = form.targetPage().value();
        if (!srcPage || !tgtPage) {
            return;
        }

        // Show a confirmation dialog
        if (!await this.dialogSvc.confirm(
                $localize`Are you sure you want to move all data to the target page and permanently delete the source page?`,
                $localize`Move data`,
                {actionType: 'warning'})) {
            return;
        }

        // Run data move with the API
        await this.submitting.asPromise(this.api.domainPageMoveData(srcPage.id!, {targetPageId: tgtPage.id!}));

        // Add a success toast
        this.toastSvc.success({messageId: 'data-updated', keepOnRouteChange: true});

        // Go back to the page list
        await this.router.navigate([Paths.manage.domains, srcPage.domainId, 'pages']);
    }
}
