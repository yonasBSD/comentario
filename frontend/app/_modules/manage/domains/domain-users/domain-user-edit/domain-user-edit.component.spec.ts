import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainUserEditComponent } from './domain-user-edit.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService, provideMockToastService } from '../../../../../_testing/_mocks';

describe('DomainUserEditComponent', () => {

    let component: DomainUserEditComponent;
    let fixture: ComponentFixture<DomainUserEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DomainUserEditComponent],
            providers: [
                provideMockConfigService(),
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
