import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainUserEditComponent } from './domain-user-edit.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockDomainSelectorService, provideMockToastService } from '../../../../../_utils/_mocks.spec';

describe('DomainUserEditComponent', () => {

    let component: DomainUserEditComponent;
    let fixture: ComponentFixture<DomainUserEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainUserEditComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockDomainSelectorService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainUserEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
