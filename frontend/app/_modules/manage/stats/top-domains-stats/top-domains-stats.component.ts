import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DomainStatsItem } from '../../../../../generated-api';
import { Paths } from '../../../../_utils/consts';

@Component({
    selector: 'app-top-domains-stats',
    templateUrl: './top-domains-stats.component.html',
    imports: [
        RouterLink,
        DecimalPipe,
    ],
})
export class TopDomainsStatsComponent {

    /** Top domains items. */
    readonly items = input<DomainStatsItem[]>();

    /** Title to display above the list. */
    readonly title = input<string>();

    /** Name of the metric, a plural to be appended to the corresponding figure. */
    readonly metricName = input<string>();

    readonly Paths = Paths;
}
