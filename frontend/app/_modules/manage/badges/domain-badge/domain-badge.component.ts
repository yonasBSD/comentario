import { Component, computed, inject } from '@angular/core';
import { DomainSelectorService } from '../../_services/domain-selector.service';

/**
 * Component that shows a badge for the currently selected domain, if any, otherwise a badge reading "All domains."
 */
@Component({
    selector: 'app-domain-badge',
    templateUrl: './domain-badge.component.html',
    host: {class: 'overflow-hidden'},
    imports: [],
})
export class DomainBadgeComponent {

    readonly domainMeta = inject(DomainSelectorService).domainMetaSignal;
    readonly domainHost = computed(() => this.domainMeta()?.domain?.host);

}
