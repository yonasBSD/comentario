import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { UserPropertiesComponent } from './user-properties.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockPrincipalService, provideMockToastService } from '../../../../_utils/_mocks.spec';

describe('UserPropertiesComponent', () => {

    let component: UserPropertiesComponent;
    let fixture: ComponentFixture<UserPropertiesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    ReactiveFormsModule,
                    UserPropertiesComponent,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockToastService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(UserPropertiesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
