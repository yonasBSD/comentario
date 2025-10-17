import { Component, effect, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBan, faLock, faUserLock } from '@fortawesome/free-solid-svg-icons';
import { ApiGeneralService, User } from '../../../../../generated-api';
import { Sort } from '../../_models/sort';
import { ProcessingStatus } from '../../../../_utils/processing-status';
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

/** Criteria used to filter the list. */
interface UserManagerFilter {
    /** Search substring. */
    pattern?: string;
}

@Component({
    selector: 'app-user-manager',
    templateUrl: './user-manager.component.html',
    imports: [
        InfoBlockComponent,
        SortSelectorComponent,
        SortPropertyComponent,
        ReactiveFormsModule,
        RouterLink,
        UserAvatarComponent,
        FaIconComponent,
        SuperuserBadgeComponent,
        CurrentUserBadgeComponent,
        IdentityProviderIconComponent,
        ListFooterComponent,
        LoaderDirective,
        DecimalPipe,
    ],
})
export class UserManagerComponent {

    private readonly api       = inject(ApiGeneralService);
    private readonly configSvc = inject(ConfigService);

    /** Sort used for ordering items. */
    readonly sort = new Sort(['email', 'name', 'created', 'federatedIdP'], 'email', false);

    readonly usersLoading = new ProcessingStatus();
    readonly filterForm = inject(FormBuilder).nonNullable.group({
        pattern: '',
    });

    /** Create a filter signal. */
    readonly filter = inject(ViewFilterSortService).filterSignal<UserManagerFilter>('userManager', this.filterForm, this.sort);

    /** Current page number, reset on filter/sort change. */
    readonly pageNum = linkedSignal(() => Utils.dependentValue(1, this.sort.spec, this.filter));

    /** Loaded list of users. */
    readonly users: User[] = [];

    /** Whether there are more results to load. */
    canLoadMore = true;

    // Icons
    readonly faBan      = faBan;
    readonly faLock     = faLock;
    readonly faUserLock = faUserLock;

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
            this.users.splice(0);
        }

        // Fetch user list
        const filter = this.filter();
        const sort   = this.sort.spec();
        this.api.userList(filter.pattern, pageNum, sort.property, sort.descending)
            .pipe(this.usersLoading.processing())
            .subscribe(r => {
                if (r.users) {
                    this.users.push(...r.users);
                }
                this.canLoadMore = this.configSvc.canLoadMore(r.users);
            });
    }
}
