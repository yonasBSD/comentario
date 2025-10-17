import { Component, effect, inject, linkedSignal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faUserLock } from '@fortawesome/free-solid-svg-icons';
import { Sort } from '../../../_models/sort';
import { ApiGeneralService, DomainUser, User } from '../../../../../../generated-api';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ProcessingStatus } from '../../../../../_utils/processing-status';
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

/** Criteria used to filter the list. */
interface DomainUserManagerFilter {
    /** Search substring. */
    pattern?: string;
}

@Component({
    selector: 'app-domain-user-manager',
    templateUrl: './domain-user-manager.component.html',
    imports: [
        DomainBadgeComponent,
        InfoBlockComponent,
        SortSelectorComponent,
        SortPropertyComponent,
        ReactiveFormsModule,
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
    ],
})
export class DomainUserManagerComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly configSvc         = inject(ConfigService);

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMetaSignal;

    /** Sort used for ordering items. */
    readonly sort = new Sort(['email', 'name', 'created'], 'email', false);

    readonly domainUsersLoading = new ProcessingStatus();

    readonly filterForm = inject(FormBuilder).nonNullable.group({
        pattern: '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<DomainUserManagerFilter>('domainUserManager', this.filterForm, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Loaded list of domain users. */
    readonly domainUsers: DomainUser[] = [];

    /** Whether there are more results to load. */
    canLoadMore = true;

    /** Map of users for the loaded domain users. */
    readonly userMap = new Map<string, User>();

    // Icons
    readonly faBan      = faBan;
    readonly faUserLock = faUserLock;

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
            this.domainUsers.splice(0);
            this.userMap.clear();
        }

        // Load the domain user list
        const filter = this.filter();
        const sort   = this.sort.spec();
        this.api.domainUserList(domain.id!, filter.pattern, pageNum, sort.property, sort.descending)
            .pipe(this.domainUsersLoading.processing())
            .subscribe(r => {
                if (r.domainUsers) {
                    this.domainUsers.push(...r.domainUsers);
                }
                this.canLoadMore = this.configSvc.canLoadMore(r.domainUsers);

                // Make a map of user ID => user
                r.users?.forEach(u => this.userMap.set(u.id!, u));
            });
    }
}
