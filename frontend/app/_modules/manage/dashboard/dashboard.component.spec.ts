import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockPrincipalService } from '../../../_utils/_mocks.spec';

describe('DashboardComponent', () => {

    let component: DashboardComponent;
    let fixture: ComponentFixture<DashboardComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DashboardComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DashboardComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
