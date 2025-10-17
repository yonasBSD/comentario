import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { MockProvider } from 'ng-mocks';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { UserManagerComponent } from './user-manager.component';
import { ApiGeneralService } from '../../../../../generated-api';
import { mockConfigService, mockViewFilterSortService } from '../../../../_utils/_mocks.spec';

describe('UserManagerComponent', () => {

    let component: UserManagerComponent;
    let fixture: ComponentFixture<UserManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    UserManagerComponent,
                ],
                providers: [
                    MockProvider(ApiGeneralService, {userList: () => of({}) as any}),
                    mockViewFilterSortService(),
                    mockConfigService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(UserManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
