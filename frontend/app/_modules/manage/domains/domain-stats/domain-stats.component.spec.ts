import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainStatsComponent } from './domain-stats.component';
import { provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainStatsComponent', () => {

    let component: DomainStatsComponent;
    let fixture: ComponentFixture<DomainStatsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainStatsComponent],
                providers: [
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainStatsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
