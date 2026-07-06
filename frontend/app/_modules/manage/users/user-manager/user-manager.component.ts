import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { DecimalPipe } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faLock, faUserLock } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService } from '../../../../../generated-api';
import { Sort } from '../../_models/sort';
import { ConfigService } from '../../../../_services/config.service';
import { InfoBlockComponent } from '../../../tools/info-block/info-block.component';
import { SortSelectorComponent } from '../../sort-selector/sort-selector.component';
import { SortPropertyComponent } from '../../sort-selector/sort-property/sort-property.component';
import { UserAvatarComponent } from '../../../tools/user-avatar/user-avatar.component';
import { SuperuserBadgeComponent } from '../../badges/superuser-badge/superuser-badge.component';
import { CurrentUserBadgeComponent } from '../../badges/current-user-badge/current-user-badge.component';
import { IdentityProviderIconComponent } from '../../../tools/identity-provider-icon/identity-provider-icon.component';
import { ListFooterComponent } from '../../../tools/list-footer/list-footer.component';
import { LoaderDirective } from '../../../tools/_directives/loader.directive';
import { ViewFilterSortService } from '../../../../_services/view-filter-sort.service';
import { Utils } from '../../../../_utils/utils';
import { paged } from '../../../../_utils/resource';

/** Criteria used to filter the list. */
interface UserManagerFilter {
    /** Search substring. */
    pattern: string;
}

@Component({
    selector: 'app-user-manager',
    templateUrl: './user-manager.component.html',
    imports: [
        InfoBlockComponent,
        SortSelectorComponent,
        SortPropertyComponent,
        RouterLink,
        UserAvatarComponent,
        FaIconComponent,
        SuperuserBadgeComponent,
        CurrentUserBadgeComponent,
        IdentityProviderIconComponent,
        ListFooterComponent,
        LoaderDirective,
        DecimalPipe,
        FormField,
    ],
})
export class UserManagerComponent {

    private readonly api       = inject(ApiGeneralService);
    private readonly configSvc = inject(ConfigService);

    /** Sort used for ordering items. */
    readonly sort = new Sort(['email', 'name', 'created', 'federatedIdP'], 'email', false);

    readonly filterModel = signal<UserManagerFilter>({pattern: ''});

    readonly filterForm = form(this.filterModel);

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<UserManagerFilter>('userManager', this.filterModel, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Resource for the last requested users page. */
    readonly rsUsersPage = rxResource({
        params:       () => ({filter: this.filter(), pageNum: this.pageNum(), sort: this.sort.spec()}),
        stream:       ({params}) => this.api.userList(params.filter.pattern, params.pageNum, params.sort.property, params.sort.descending),
        defaultValue: {users: []},
    });

    /** Loaded list of users. */
    readonly users = paged(this.rsUsersPage.snapshot, this.pageNum, v => v.users);

    /** Whether there are more results to load. */
    readonly canLoadMore = computed(() => this.rsUsersPage.hasValue() && this.configSvc.canLoadMore(this.rsUsersPage.value().users));

    // Icons
    readonly faBan      = faBan;
    readonly faLock     = faLock;
    readonly faUserLock = faUserLock;

    loadMore() {
        this.pageNum.update(i => i+1);
    }
}
