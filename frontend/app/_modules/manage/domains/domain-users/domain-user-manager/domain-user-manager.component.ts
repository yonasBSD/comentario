import { Component, computed, inject, linkedSignal, ResourceSnapshot, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faUserLock } from '@fortawesome/free-solid-svg-icons';
import { Sort } from '../../../_models/sort';
import { ApiGeneralService, DomainUserList200Response, DomainUserRole, User } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ConfigService } from '../../../../../_services/config.service';
import { DomainBadgeComponent } from '../../../badges/domain-badge/domain-badge.component';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { SortSelectorComponent } from '../../../sort-selector/sort-selector.component';
import { SortPropertyComponent } from '../../../sort-selector/sort-property/sort-property.component';
import { UserAvatarComponent } from '../../../../tools/user-avatar/user-avatar.component';
import { DomainUserRoleBadgeComponent } from '../../../badges/domain-user-role-badge/domain-user-role-badge.component';
import { SuperuserBadgeComponent } from '../../../badges/superuser-badge/superuser-badge.component';
import { CurrentUserBadgeComponent } from '../../../badges/current-user-badge/current-user-badge.component';
import { IdentityProviderIconComponent } from '../../../../tools/identity-provider-icon/identity-provider-icon.component';
import { ListFooterComponent } from '../../../../tools/list-footer/list-footer.component';
import { LoaderDirective } from '../../../../tools/_directives/loader.directive';
import { ViewFilterSortService } from '../../../../../_services/view-filter-sort.service';
import { Utils } from '../../../../../_utils/utils';
import { paged, resValue } from '../../../../../_utils/resource';

/** Criteria used to filter the list. */
interface DomainUserManagerFilter {
    /** Domain user role to filter by, empty for any role. */
    role: DomainUserRole | '';
    /** Search substring. */
    pattern: string;
}

@Component({
    selector: 'app-domain-user-manager',
    templateUrl: './domain-user-manager.component.html',
    imports: [
        DomainBadgeComponent,
        InfoBlockComponent,
        SortSelectorComponent,
        SortPropertyComponent,
        RouterLink,
        UserAvatarComponent,
        DomainUserRoleBadgeComponent,
        SuperuserBadgeComponent,
        FaIconComponent,
        CurrentUserBadgeComponent,
        IdentityProviderIconComponent,
        ListFooterComponent,
        LoaderDirective,
        DecimalPipe,
        FormField,
    ],
})
export class DomainUserManagerComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly configSvc         = inject(ConfigService);

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Sort used for ordering items. */
    readonly sort = new Sort(['email', 'name', 'created'], 'email', false);

    readonly filterModel = signal<DomainUserManagerFilter>({role: '', pattern: ''});

    readonly filterForm = form(this.filterModel);

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainUserManagerFilter>('domainUserManager', this.filterModel, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Resource for the last requested domain users page. */
    readonly rsDomainUsersPage = rxResource({
        params: () => this.domainMeta().domain ?
            ({domainId: this.domainMeta().domain!.id!, filter: this.filter(), pageNum: this.pageNum(), sort: this.sort.spec()}) :
            undefined,
        stream: ({params}) => this.api.domainUserList(
            params.domainId,
            params.filter.role || undefined,
            params.filter.pattern,
            params.pageNum,
            params.sort.property,
            params.sort.descending),
        defaultValue: {domainUsers: []},
    });

    /** Loaded list of domain users. */
    readonly domainUsers = paged(this.rsDomainUsersPage.snapshot, this.pageNum, v => v.domainUsers);

    /** Loaded users, as a map (ID => user). */
    readonly users = linkedSignal<ResourceSnapshot<DomainUserList200Response>, Map<string, User>>({
        source:      this.rsDomainUsersPage.snapshot,
        computation: (snap, prev) => {
            // Empty the map on the first page, otherwise reuse the existing values
            const r = this.pageNum() > 1 && prev?.value ? prev.value : new Map<string, User>();

            // Otherwise complete it with added records
            if (snap.status === 'resolved') {
                snap.value?.users?.forEach(u => r.set(u.id!, u));
            }
            return r;
        },
    });

    /** Whether there are more results to load. */
    readonly canLoadMore = computed(() => this.configSvc.canLoadMore(resValue(this.rsDomainUsersPage)?.domainUsers));

    // Icons
    readonly faBan      = faBan;
    readonly faUserLock = faUserLock;

    loadMore() {
        this.pageNum.update(i => i+1);
    }
}
