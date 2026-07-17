import { Component, DebugElement, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { form, FormRoot, required } from '@angular/forms/signals';
import { SubmitFormDirective } from './submit-form.directive';

@Component({
    template: `
        <form [formRoot]="testForm" appSubmitForm>
            <input id="name" type="text"/>
        </form>
    `,
    imports: [SubmitFormDirective, FormRoot],
})
class TestComponent {

    submitAction = vi.fn();

    readonly model = signal({name: 'Douglas'});

    readonly testForm = form(
        this.model,
        path => required(path.name),
        {submission: {action: () => this.submitAction()}});
}

describe('SubmitFormDirective', () => {

    let fixture: ComponentFixture<TestComponent>;
    let component: TestComponent;
    let de: DebugElement[];
    let formEl: HTMLFormElement;
    let input: HTMLInputElement;

    const ctrlEnter = () => new KeyboardEvent('keydown', {key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true});

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SubmitFormDirective, TestComponent],
        })
            .compileComponents();
        fixture = TestBed.createComponent(TestComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();

        // All elements with an attached directive
        de = fixture.debugElement.queryAll(By.directive(SubmitFormDirective));

        // Fetch the native elements
        formEl = de[0].nativeElement as HTMLFormElement;
        input = formEl.querySelector('input')!;
    });

    it('binds to element', () => {
        expect(de.length).toBe(1);
        expect(formEl).toBeTruthy();
    });

    it('submits the form on Ctrl+Enter', () => {
        formEl.dispatchEvent(ctrlEnter());
        expect(component.submitAction).toHaveBeenCalledTimes(1);
    });

    it('submits the form on Ctrl+Enter in a child element', () => {
        input.dispatchEvent(ctrlEnter());
        expect(component.submitAction).toHaveBeenCalledTimes(1);
    });

    it('prevents the default event handling', () => {
        // dispatchEvent() returns false when preventDefault() was called
        expect(formEl.dispatchEvent(ctrlEnter())).toBe(false);
    });

    it('ignores Enter without Ctrl', () => {
        const event = new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true});
        expect(formEl.dispatchEvent(event)).toBe(true);
        expect(component.submitAction).not.toHaveBeenCalled();
    });

    it('doesn\'t invoke the action when the form is invalid, marking it touched', () => {
        // Make the form invalid
        component.model.set({name: ''});
        fixture.detectChanges();
        expect(component.testForm.name().touched()).toBe(false);

        // Try to submit: the action isn't run, but the form is marked touched
        formEl.dispatchEvent(ctrlEnter());
        expect(component.submitAction).not.toHaveBeenCalled();
        expect(component.testForm.name().touched()).toBe(true);
    });
});
