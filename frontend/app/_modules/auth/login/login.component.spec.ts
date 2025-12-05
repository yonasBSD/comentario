import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockAuthService, provideMockConfiguration, provideMockToastService } from '../../../_utils/_mocks.spec';

describe('LoginComponent', () => {
    let component: LoginComponent;
    let fixture: ComponentFixture<LoginComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [LoginComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockConfiguration(),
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
