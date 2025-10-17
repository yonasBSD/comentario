import { Component, effect, inject, linkedSignal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { UntilDestroy } from '@ngneat/until-destroy';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, DomainPage } from '../../../../../../generated-api';
import { Sort } from '../../../_models/sort';
import { ProcessingStatus } from '../../../../../_utils/processing-status';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ConfigService } from '../../../../../_services/config.service';
import { DomainBadgeComponent } from '../../../badges/domain-badge/domain-badge.component';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { SortSelectorComponent } from '../../../sort-selector/sort-selector.component';
import { SortPropertyComponent } from '../../../sort-selector/sort-property/sort-property.component';
import { ListFooterComponent } from '../../../../tools/list-footer/list-footer.component';
import { LoaderDirective } from '../../../../tools/_directives/loader.directive';
import { ViewFilterSortService } from '../../../../../_services/view-filter-sort.service';
import { Utils } from '../../../../../_utils/utils';

/** Criteria used to filter the list. */
interface DomainPageManagerFilter {
    /** Search substring. */
    pattern?: string;
}

@UntilDestroy()
@Component({
    selector: 'app-domain-page-manager',
    templateUrl: './domain-page-manager.component.html',
    imports: [
        DomainBadgeComponent,
        InfoBlockComponent,
        SortSelectorComponent,
        SortPropertyComponent,
        ReactiveFormsModule,
        RouterLink,
        DecimalPipe,
        FaIconComponent,
        ListFooterComponent,
        LoaderDirective,
    ],
})
export class DomainPageManagerComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly configSvc         = inject(ConfigService);

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMetaSignal;

    /** Sort used for ordering items. */
    readonly sort = new Sort(['path', 'title', 'created', 'countComments', 'countViews'], 'path', false);

    readonly pagesLoading = new ProcessingStatus();

    readonly filterForm = inject(FormBuilder).nonNullable.group({
        pattern: '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainPageManagerFilter>('domainPageManager', this.filterForm, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Loaded list of domain pages. */
    readonly domainPages: DomainPage[] = [];

    /** Whether there are more results to load. */
    canLoadMore = true;

    // Icons
    readonly faUpRightFromSquare = faUpRightFromSquare;

    constructor() {
        // Reload on sort/filter/page changes
        effect(() => this.reload());
    }

    loadMore() {
        this.pageNum.update(i => i+1);
    }

    private reload() {
        // Nothing can be loaded unless a domain is selected
        const domain = this.domainMeta()?.domain;
        if (!domain) {
            return;
        }

        // Reset the list on the first page
        const pageNum = this.pageNum();
        if (pageNum === 1) {
            this.domainPages.splice(0);
        }

        // Load domain page list
        const filter = this.filter();
        const sort   = this.sort.spec();
        this.api.domainPageList(domain.id!, filter.pattern, pageNum, sort.property, sort.descending)
            .pipe(this.pagesLoading.processing())
            .subscribe(r => {
                if (r.pages) {
                    this.domainPages.push(...r.pages);
                }
                this.canLoadMore = this.configSvc.canLoadMore(r.pages);
            });
    }
}
