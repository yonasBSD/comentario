import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockAuthService, provideMockConfigService, provideMockConfiguration, provideMockToastService } from '../../../_testing/_mocks';

describe('LoginComponent', () => {
    let component: LoginComponent;
    let fixture: ComponentFixture<LoginComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [LoginComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockConfiguration(),
                provideMockConfigService(),
                provideMockToastService(),
                provideMockAuthService(),
                provideMockActivatedRoute(),
            ],
        })
            .compileComponents();

        fixture = TestBed.createComponent(LoginComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
