import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DailyStatsChartComponent } from './daily-stats-chart.component';
import { provideMockConfigService } from '../../../../_testing/_mocks';

describe('DailyStatsChartComponent', () => {

    let component: DailyStatsChartComponent;
    let fixture: ComponentFixture<DailyStatsChartComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DailyStatsChartComponent],
            providers: [
                provideMockConfigService(),
            ],
        })
            .compileComponents();

        fixture = TestBed.createComponent(DailyStatsChartComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
