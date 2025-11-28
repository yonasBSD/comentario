import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { LoginComponent } from './login.component';
import { provideMockApiGeneralService, provideMockAuthService, provideMockConfiguration, provideMockToastService } from '../../../_utils/_mocks.spec';

describe('LoginComponent', () => {
    let component: LoginComponent;
    let fixture: ComponentFixture<LoginComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    LoginComponent,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockConfiguration(),
                    provideMockToastService(),
                    provideMockAuthService(),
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
