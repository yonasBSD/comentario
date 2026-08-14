import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { Observable, of } from 'rxjs';
import { ApiGeneralService } from '../../../../../generated-api';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { DailyStatsChartComponent } from '../daily-stats-chart/daily-stats-chart.component';
import { NoDataComponent } from '../../../tools/no-data/no-data.component';
import { PieStatsChartComponent } from '../pie-stats-chart/pie-stats-chart.component';
import { TopPagesStatsComponent } from '../top-pages-stats/top-pages-stats.component';
import { LoaderDirective } from '../../../tools/_directives/loader.directive';
import { ConfigService } from '../../../../_services/config.service';
import { TopDomainsStatsComponent } from '../top-domains-stats/top-domains-stats.component';
import { resValue } from '../../../../_utils/resource';

@Component({
    selector: 'app-stats',
    templateUrl: './stats.component.html',
    imports: [
        DecimalPipe,
        SpinnerDirective,
        DailyStatsChartComponent,
        NoDataComponent,
        PieStatsChartComponent,
        TopPagesStatsComponent,
        LoaderDirective,
        TopDomainsStatsComponent,
    ],
})
export class StatsComponent {

    private readonly api = inject(ApiGeneralService);
    private readonly staticConfig = inject(ConfigService).staticConfig;

    /** ID of the domain to collect the statistics for. If '', statistics for all domains of the current user is collected. */
    readonly domainId = input<string | undefined>();

    /** Whether page view statistics gathering is enabled. */
    readonly viewStatsEnabled = this.staticConfig.pageViewStatsEnabled;

    /** Number of days of statistics to request from the backend. Defaults to the stats retention period configured on the backend. */
    readonly numberOfDays = input<number>(this.staticConfig.pageViewStatsMaxDays);

    /** Parameters for fetching stats resources. */
    readonly statsParams = computed(() => {
        const domainId = this.domainId();
        return domainId === undefined ? undefined : {domainId, numberOfDays: this.numberOfDays()};
    });

    /** Daily page views resource. */
    readonly rsDailyViews = rxResource({
        params: this.statsParams,
        stream: ({params}) => this.emptyIfNoViews(() => this.api.dashboardDailyStats('views', params.numberOfDays, params.domainId)),
    });

    /** Daily comments resource, started as soon as rsDailyViews is done loading. */
    readonly rsDailyComments = rxResource({
        params: ({chain}) => chain(this.rsDailyViews) && this.statsParams(),
        stream: ({params}) => this.api.dashboardDailyStats('comments', params.numberOfDays, params.domainId),
    });

    /** Total number of page views. */
    readonly totalViews = computed(() => resValue(this.rsDailyViews)?.reduce((a, n) => a + n, 0));

    /** Total number of page comments. */
    readonly totalComments = computed(() => resValue(this.rsDailyComments)?.reduce((a, n) => a + n, 0));

    /** Page views by country. */
    readonly rsViewsByCountry = rxResource({
        params: ({chain}) => chain(this.rsDailyComments) && this.statsParams(),
        stream: ({params}) => this.emptyIfNoViews(() => this.api.dashboardPageViewStats('country', params.numberOfDays, params.domainId)),
    });

    /** Page views by device. */
    readonly rsViewsByDevice = rxResource({
        params: ({chain}) => chain(this.rsViewsByCountry) && this.statsParams(),
        stream: ({params}) => this.emptyIfNoViews(() => this.api.dashboardPageViewStats('device', params.numberOfDays, params.domainId)),
    });

    /** Page views by browser. */
    readonly rsViewsByBrowser = rxResource({
        params: ({chain}) => chain(this.rsViewsByDevice) && this.statsParams(),
        stream: ({params}) => this.emptyIfNoViews(() => this.api.dashboardPageViewStats('browser', params.numberOfDays, params.domainId)),
    });

    /** Page views by OS. */
    readonly rsViewsByOs = rxResource({
        params: ({chain}) => chain(this.rsViewsByBrowser) && this.statsParams(),
        stream: ({params}) => this.emptyIfNoViews(() => this.api.dashboardPageViewStats('os', params.numberOfDays, params.domainId)),
    });

    /** Top performing pages. */
    readonly rsTopPages = rxResource({
        params: ({chain}) => chain(this.rsViewsByOs) && this.statsParams(),
        stream: ({params}) => this.api.dashboardPageStats(params.numberOfDays, params.domainId),
    });

    /** Top performing domains. */
    readonly rsTopDomains = rxResource({
        params: ({chain}) => chain(this.rsTopPages) && this.domainId() === '' ? this.statsParams() : undefined,
        stream: ({params}) => this.api.dashboardDomainStats(params.numberOfDays),
    });

    /**
     * Return an empty array Observable if page view gathering is disabled on the backend, otherwise run the provided
     * supplier and return its result.
     * @private
     */
    private emptyIfNoViews<T extends any[]>(supplier: () => Observable<T>): Observable<T> {
        return this.viewStatsEnabled ? supplier() : of([] as unknown as T);
    }
}
