import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { MockProvider } from 'ng-mocks';
import { CommentListComponent } from './comment-list.component';
import { ApiGeneralService } from '../../../../../../generated-api';
import { mockConfigService, mockDomainSelector, mockViewFilterSortService } from '../../../../../_utils/_mocks.spec';

describe('CommentListComponent', () => {

    let component: CommentListComponent;
    let fixture: ComponentFixture<CommentListComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    CommentListComponent,
                ],
                providers: [
                    MockProvider(ApiGeneralService),
                    mockConfigService(),
                    mockDomainSelector(),
                    mockViewFilterSortService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(CommentListComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
