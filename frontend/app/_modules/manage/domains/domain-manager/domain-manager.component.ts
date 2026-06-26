import { Component, computed, effect, inject, linkedSignal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faPlus } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, Domain, DomainUser } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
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

/** Criteria used to filter the list. */
interface DomainManagerFilter {
    /** Search substring. */
    pattern?: string;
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
        ReactiveFormsModule,
        LoaderDirective,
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

    readonly domainsLoading = processingStatus();
    readonly domainLoading = this.domainSelectorSvc.domainLoading;

    readonly filterForm = inject(FormBuilder).nonNullable.group({
        pattern: '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainManagerFilter>('domainManager', this.filterForm, this.sort);

    /** Whether a filter is currently active. */
    readonly filterActive = computed<boolean>(() => !!this.filter().pattern);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    readonly Paths = Paths;

    /** Loaded list of domains. */
    readonly domains: Domain[] = [];

    /** Whether there are more results to load. */
    canLoadMore = true;

    /** Map that connects domain IDs to domain users. */
    readonly domainUsers = new Map<string, DomainUser>();

    // Icons
    readonly faCheck = faCheck;
    readonly faPlus  = faPlus;

    constructor() {
        // Reload on sort/filter/page changes
        effect(() => this.reload());
    }

    loadMore() {
        this.pageNum.update(i => i+1);
    }

    private reload() {
        // Reset the list on the first page
        const pageNum = this.pageNum();
        if (pageNum === 1) {
            this.domains.splice(0);
            this.domainUsers.clear();
        }

        // Fetch domain list
        const filter = this.filter();
        const sort   = this.sort.spec();
        this.api.domainList(filter.pattern, pageNum, sort.property, sort.descending)
            .pipe(this.domainsLoading.processing())
            .subscribe(r => {
                // Add all loaded domains
                if (r.domains) {
                    this.domains.push(...r.domains);
                }
                this.canLoadMore = this.configSvc.canLoadMore(r.domains);

                // If there's a selected domain, add it to the list
                const curDomain = this.domainMeta().domain;
                if (curDomain) {
                    // If not in the search mode, or the current domain is on the list, insert it as the first item
                    if (!this.filterActive() || this.domains.some(d => d.id === curDomain.id)) {
                        this.domains.splice(0, 0, curDomain);
                    }

                    // Make sure it isn't duplicated on the list
                    const idx = this.domains.findIndex((d, i) => i > 0 && d.id === curDomain.id);
                    if (idx > 0) {
                        this.domains.splice(idx, 1);
                    }
                }

                // Make a map of domain ID => domain users
                r.domainUsers?.forEach(du => this.domainUsers.set(du.domainId!, du));
            });
    }
}
