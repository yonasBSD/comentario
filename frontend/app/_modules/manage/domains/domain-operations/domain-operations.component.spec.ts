import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainOperationsComponent } from './domain-operations.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockDomainEventService, provideMockDomainSelectorService, provideMockToastService } from '../../../../_utils/_mocks.spec';

describe('DomainOperationsComponent', () => {

    let component: DomainOperationsComponent;
    let fixture: ComponentFixture<DomainOperationsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainOperationsComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockDomainEventService(),
                    provideMockDomainSelectorService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainOperationsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
