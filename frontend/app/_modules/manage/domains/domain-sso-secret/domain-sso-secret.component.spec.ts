import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainSsoSecretComponent } from './domain-sso-secret.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService } from '../../../../_testing/_mocks';

describe('DomainSsoSecretComponent', () => {

    let component: DomainSsoSecretComponent;
    let fixture: ComponentFixture<DomainSsoSecretComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DomainSsoSecretComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockDomainSelectorService(),
            ],
        })
            .compileComponents();
        fixture = TestBed.createComponent(DomainSsoSecretComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
