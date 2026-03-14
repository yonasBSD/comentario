import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainManagerComponent } from './domain-manager.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService, provideMockViewFilterSortService } from '../../../../_testing/_mocks';

describe('DomainManagerComponent', () => {

    let component: DomainManagerComponent;
    let fixture: ComponentFixture<DomainManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DomainManagerComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockViewFilterSortService(),
                provideMockConfigService(),
                provideMockDomainSelectorService(),
            ],
        })
            .compileComponents();

        fixture = TestBed.createComponent(DomainManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
