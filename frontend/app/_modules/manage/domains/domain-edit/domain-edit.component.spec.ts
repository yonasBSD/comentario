import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainEditComponent } from './domain-edit.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockDomainEventService, provideMockDomainSelectorService, provideMockToastService } from '../../../../_utils/_mocks.spec';

describe('DomainEditComponent', () => {

    let component: DomainEditComponent;
    let fixture: ComponentFixture<DomainEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainEditComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockDomainEventService(),
                    provideMockConfigService(),
                    provideMockDomainSelectorService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
