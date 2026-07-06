import { Component, computed, inject, linkedSignal, ResourceSnapshot, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faPlus } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, DomainList200Response, DomainUser } from '../../../../../generated-api';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { ConfigService } from '../../../../_services/config.service';
import { Sort } from '../../_models/sort';
import { InstanceConfigItemKey } from '../../../../_models/config';
import { InfoBlockComponent } from '../../../tools/info-block/info-block.component';
import { SortSelectorComponent } from '../../sort-selector/sort-selector.component';
import { DomainUserRoleBadgeComponent } from '../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { ListFooterComponent } from '../../../tools/list-footer/list-footer.component';
import { SortPropertyComponent } from '../../sort-selector/sort-property/sort-property.component';
import { LoaderDirective } from '../../../tools/_directives/loader.directive';
import { ViewFilterSortService } from '../../../../_services/view-filter-sort.service';
import { Utils } from '../../../../_utils/utils';
import { PrincipalService } from '../../../../_services/principal.service';
import { paged } from '../../../../_utils/resource';

/** Criteria used to filter the list. */
interface DomainManagerFilter {
    /** Search substring. */
    pattern: string;
}

@Component({
    selector: 'app-domain-manager',
    templateUrl: './domain-manager.component.html',
    imports: [
        InfoBlockComponent,
        RouterLink,
        FaIconComponent,
        SortSelectorComponent,
        DomainUserRoleBadgeComponent,
        DecimalPipe,
        ListFooterComponent,
        SortPropertyComponent,
        LoaderDirective,
        FormField,
    ],
})
export class DomainManagerComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly configSvc         = inject(ConfigService);

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    /** Whether the user is allowed to add a domain. */
    readonly canAdd = computed<boolean>(() => {
        // If the user isn't a superuser and owns no domains yet, check whether new owners are allowed
        const p = this.principal();
        return !!p?.isSuperuser ||
            !!p?.countDomainsOwned ||
            !!this.configSvc.dynamicConfig()?.get(InstanceConfigItemKey.operationNewOwnerEnabled)?.val;
    });

    /** Sort used for ordering items. */
    readonly sort = new Sort(['name', 'host', 'created', 'countComments', 'countViews'], 'host', false);

    readonly domainLoading = this.domainSelectorSvc.domainLoading;

    readonly filterModel = signal<DomainManagerFilter>({pattern: ''});

    readonly filterForm = form(this.filterModel);

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainManagerFilter>('domainManager', this.filterModel, this.sort);

    /** Whether a filter is currently active. */
    readonly filterActive = computed<boolean>(() => !!this.filter().pattern);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Resource for the last requested domains page. */
    readonly rsDomainsPage = rxResource({
        params:       () => ({filter: this.filter(), pageNum: this.pageNum(), sort: this.sort.spec()}),
        stream:       ({params}) => this.api.domainList(params.filter.pattern, params.pageNum, params.sort.property, params.sort.descending),
        defaultValue: {domains: []},
    });

    /** Loaded list of domains. */
    readonly domains = paged(this.rsDomainsPage.snapshot, this.pageNum, v => {
        const domainPage = v.domains ?? [];

        // If there's a selected domain, add it to the list
        const curDomain = this.domainMeta().domain;
        if (curDomain) {
            // When loading the very first portion of domains: if not in the search mode, or the current domain passes
            // the filter, insert it as the first item
            if (this.pageNum() === 1) {
                const s = this.filter().pattern?.toLowerCase();
                if (!s || curDomain.host.toLocaleLowerCase().includes(s) || curDomain.name?.toLocaleLowerCase().includes(s)) {
                    domainPage.splice(0, 0, curDomain);
                }
            }

            // Make sure it isn't duplicated on the list
            const idx = domainPage.findIndex((d, i) => i > 0 && d.id === curDomain.id);
            if (idx > 0) {
                domainPage.splice(idx, 1);
            }
        }
        return domainPage;
    });

    /** Whether there are more results to load. */
    readonly canLoadMore = computed(() => this.rsDomainsPage.hasValue() && this.configSvc.canLoadMore(this.rsDomainsPage.value().domains));

    /** Loaded domain users for the currently authenticated user, as a map (domain ID => domainUser). */
    readonly domainUsers = linkedSignal<ResourceSnapshot<DomainList200Response>, Map<string, DomainUser>>({
        source:      this.rsDomainsPage.snapshot,
        computation: (snap, prev) => {
            // Empty the map on the first page, otherwise reuse the existing values
            const r = this.pageNum() > 1 && prev?.value ? prev.value : new Map<string, DomainUser>();

            // Otherwise complete it with added records
            if (snap.status === 'resolved') {
                snap.value?.domainUsers?.forEach(du => r.set(du.domainId!, du));
            }
            return r;
        },
    });

    readonly Paths = Paths;

    // Icons
    readonly faCheck = faCheck;
    readonly faPlus  = faPlus;

    loadMore() {
        this.pageNum.update(i => i+1);
    }
}
