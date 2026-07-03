import { Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { UntilDestroy } from '@ngneat/until-destroy';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService } from '../../../../../../generated-api';
import { Sort } from '../../../_models/sort';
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
import { paged } from '../../../../../_utils/resource';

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
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Sort used for ordering items. */
    readonly sort = new Sort(['path', 'title', 'created', 'countComments', 'countViews'], 'path', false);

    readonly filterForm = inject(FormBuilder).nonNullable.group({
        pattern: '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainPageManagerFilter>('domainPageManager', this.filterForm, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Resource for the last requested domain pages page. */
    readonly rsDomainPagesPage = rxResource({
        params: () => this.domainMeta().domain ?
            ({domainId: this.domainMeta().domain!.id!, filter: this.filter(), pageNum: this.pageNum(), sort: this.sort.spec()}) :
            undefined,
        stream:       ({params}) => this.api.domainPageList(params.domainId, params.filter.pattern, params.pageNum, params.sort.property, params.sort.descending),
        defaultValue: {pages: []},
    });

    /** Loaded list of domain pages. */
    readonly domainPages = paged(this.rsDomainPagesPage.snapshot, this.pageNum, v => v.pages);

    /** Whether there are more results to load. */
    readonly canLoadMore = computed(() => this.rsDomainPagesPage.hasValue() && this.configSvc.canLoadMore(this.rsDomainPagesPage.value().pages));

    // Icons
    readonly faUpRightFromSquare = faUpRightFromSquare;

    loadMore() {
        this.pageNum.update(i => i+1);
    }
}
