import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResetPasswordComponent } from './reset-password.component';
import { Configuration } from '../../../../generated-api';
import { provideMockApiGeneralService, provideMockToastService } from '../../../_utils/_mocks.spec';

describe('ResetPasswordComponent', () => {

    let component: ResetPasswordComponent;
    let fixture: ComponentFixture<ResetPasswordComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [ResetPasswordComponent],
                providers: [
                    {provide: Configuration, useValue: new Configuration()},
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(ResetPasswordComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
