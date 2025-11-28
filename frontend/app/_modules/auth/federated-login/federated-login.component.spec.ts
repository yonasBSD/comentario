import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { FederatedLoginComponent } from './federated-login.component';
import { provideMockApiGeneralService, provideMockAuthService, provideMockConfigService, provideMockConfiguration, provideMockToastService } from '../../../_utils/_mocks.spec';

describe('FederatedLoginComponent', () => {

    let component: FederatedLoginComponent;
    let fixture: ComponentFixture<FederatedLoginComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [RouterModule.forRoot([]), FederatedLoginComponent],
                providers: [
                    provideMockConfiguration(),
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockAuthService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(FederatedLoginComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
