import { Component, computed, inject } from '@angular/core';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { DomainBadgeComponent } from '../../badges/domain-badge/domain-badge.component';
import { StatsComponent } from '../../stats/stats/stats.component';

@Component({
    selector: 'app-domain-stats',
    templateUrl: './domain-stats.component.html',
    imports: [
        DomainBadgeComponent,
        StatsComponent,
    ],
})
export class DomainStatsComponent {

    private readonly domainSelectorSvc = inject(DomainSelectorService);

    /** ID of the currently selected domain. */
    readonly domainId = computed(() => this.domainSelectorSvc.domainMetaSignal()?.domain?.id);
}
