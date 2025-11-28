import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommentManagerComponent } from './comment-manager.component';
import { provideMockApiGeneralService, provideMockCommentService, provideMockConfigService, provideMockDomainSelectorService } from '../../../../../_utils/_mocks.spec';

describe('CommentManagerComponent', () => {

    let component: CommentManagerComponent;
    let fixture: ComponentFixture<CommentManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [CommentManagerComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockCommentService(),
                    provideMockConfigService(),
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(CommentManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
